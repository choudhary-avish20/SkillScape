import { userKey } from "../../../../companion/user-key";
import "server-only";
import { importRequest } from "../../../../companion/syllabus";
export const runtime = "nodejs";
export const maxDuration = 240;
export function POST(req: Request) {
  return importRequest(req, {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    apiKey: userKey(req, "Sarvam"),
  });
}
