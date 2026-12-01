import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createHmac, timingSafeEqual } from "node:crypto";
export function config(name: string) {
  return (
    (env as unknown as Record<string, string>)[name] || process.env[name] || ""
  );
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function actor(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin)
    throw new ApiError(403, "Cross-origin requests are not allowed.");
  const user = await getChatGPTUser();
  if (!user) throw new ApiError(401, "Sign in to use this workspace.");
  return user.userId;
}
export async function body(req: Request, max = 100000) {
  const reader = req.body?.getReader();
  if (!reader) throw new ApiError(400, "Missing request body.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) {
      await reader.cancel();
      throw new ApiError(413, "Request is too large.");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "Invalid JSON request.");
  }
}
export function failure(error: unknown) {
  if (error instanceof ApiError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error && typeof error === "object" && "issues" in error)
    return Response.json(
      { error: "Invalid request. Check the entered terms and amounts." },
      { status: 400 },
    );
  console.error(
    "Request failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return Response.json(
    { error: "The service could not complete this request. Please retry." },
    { status: 500 },
  );
}
export function sign(data: object) {
  const secret = config("APP_SIGNING_SECRET");
  if (secret.length < 32)
    throw new ApiError(
      503,
      "Configure APP_SIGNING_SECRET (at least 32 characters) to enable checkout.",
    );
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${createHmac("sha256", secret).update(payload).digest("hex")}`;
}
export function unsign(token: string): Record<string, any> {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra || !/^[a-f0-9]{64}$/.test(signature))
    throw new ApiError(400, "Invalid checkout context.");
  let data: Record<string, any>;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new Error();
  } catch {
    throw new ApiError(400, "Invalid checkout context.");
  }
  const expected = sign(data).split(".")[1];
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected)))
    throw new ApiError(403, "Checkout context was modified.");
  if (!data.expires || data.expires < Date.now())
    throw new ApiError(410, "Checkout context expired. Start a new attempt.");
  return data;
}
export async function razorpay(path: string, data?: object) {
  const key = config("RAZORPAY_KEY_ID"),
    secret = config("RAZORPAY_KEY_SECRET");
  if (!key.startsWith("rzp_test_") || !secret)
    throw new ApiError(
      503,
      "Configure Razorpay Test Mode credentials on the server. Live keys are rejected.",
    );
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new ApiError(
      502,
      `Razorpay returned ${response.status}. Check the Test Mode account and offer configuration.`,
    );
  return response.json() as Promise<any>;
}
