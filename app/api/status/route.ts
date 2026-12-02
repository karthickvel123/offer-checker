import { config } from "@/lib/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { extractionProvider } from "@/lib/extraction-provider";
export async function GET() {
  return Response.json(
    {
      authenticated: Boolean(await getChatGPTUser()),
      extraction: extractionProvider(config).ready,
      payments:
        config("RAZORPAY_KEY_ID").startsWith("rzp_test_") &&
        Boolean(config("RAZORPAY_KEY_SECRET")),
      database: Boolean(config("DATABASE_URL")),
      signing: config("APP_SIGNING_SECRET").length >= 32,
      mode: "test",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
