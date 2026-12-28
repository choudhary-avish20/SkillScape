import { userKey } from "../../../../companion/user-key";
import "server-only";
import { interpretRequest } from "../../../../companion/handler";

export const runtime = "nodejs";
export async function POST(request: Request) {
  return interpretRequest(request, {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    apiKey: userKey(request, "Gemini"),
  });
}
