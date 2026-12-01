import { env } from "cloudflare:workers";
import { createHash } from "node:crypto";
import { actor, body, failure, ApiError } from "@/lib/server";
import { z } from "zod";
const schema = z
  .object({
    image: z
      .string()
      .max(7000000)
      .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/),
  })
  .strict();
const prefix = (merchant: string) =>
  createHash("sha256").update(merchant).digest("hex") + "/";
export async function POST(req: Request) {
  try {
    const merchant = await actor(req),
      { image } = schema.parse(await body(req, 7100000));
    if (!env.BUCKET)
      throw new ApiError(503, "Private poster storage is not configured.");
    const mime = image.slice(5, image.indexOf(";")),
      bytes = Buffer.from(image.split(",")[1], "base64");
    const png = bytes
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp =
      bytes.subarray(0, 4).toString() === "RIFF" &&
      bytes.subarray(8, 12).toString() === "WEBP";
    if (
      bytes.length > 5 * 1024 * 1024 ||
      !(
        (mime === "image/png" && png) ||
        (mime === "image/jpeg" && jpeg) ||
        (mime === "image/webp" && webp)
      )
    )
      throw new ApiError(400, "Invalid image or image exceeds 5 MB.");
    const key = prefix(merchant) + crypto.randomUUID();
    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
    return Response.json({
      key,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
  } catch (e) {
    return failure(e);
  }
}
export async function GET(req: Request) {
  try {
    const merchant = await actor(req),
      key = new URL(req.url).searchParams.get("key") ?? "";
    if (!key.startsWith(prefix(merchant)))
      throw new ApiError(404, "Poster not found.");
    const object = await env.BUCKET?.get(key);
    if (!object) throw new ApiError(404, "Poster not found.");
    return new Response(object.body, {
      headers: {
        "Content-Type":
          object.httpMetadata?.contentType ?? "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
