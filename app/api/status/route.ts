import { config } from "@/lib/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { extractionProvider } from "@/lib/extraction-provider";
export async function GET() {
  const user = await getChatGPTUser();
  const allowed = import.meta.env.VITE_STANDALONE !== "true" || Boolean(user);
  return Response.json(
    {
      authenticated: Boolean(user),
      extraction: allowed && extractionProvider(config).ready,
      payments:
        allowed && config("RAZORPAY_KEY_ID").startsWith("rzp_test_") &&
        Boolean(config("RAZORPAY_KEY_SECRET")),
      database: allowed && Boolean(config("DATABASE_URL")),
      signing: allowed && config("APP_SIGNING_SECRET").length >= 32,
      mode: "test",
      defaultOfferId: allowed && /^offer_[A-Za-z0-9]+$/.test(config("RAZORPAY_TEST_OFFER_ID"))
        ? config("RAZORPAY_TEST_OFFER_ID")
        : undefined,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
