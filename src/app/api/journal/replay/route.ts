import { userKey } from "../../../../companion/user-key";
import "server-only";
import { replayRequest } from "../../../../companion/replay";
export const runtime = "nodejs";
export function POST(req: Request) {
  return replayRequest(req, {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    apiKey: userKey(req, "Sarvam"),
  });
}
