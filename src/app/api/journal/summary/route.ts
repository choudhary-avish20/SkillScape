import { userKey } from "../../../../companion/user-key";
import "server-only";
import { summaryRequest } from "../../../../companion/summary";
export const runtime = "nodejs";
export function POST(req: Request) {
  return summaryRequest(req, {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    apiKey: userKey(req, "Sarvam"),
  });
}
