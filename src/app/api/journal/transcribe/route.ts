import { userKey } from "../../../../companion/user-key";
import "server-only";
import { transcribeRequest } from "../../../../companion/speech";

export const runtime = "nodejs";
export async function POST(request: Request) {
  return transcribeRequest(request, {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    apiKey: userKey(request, "Sarvam"),
  });
}
