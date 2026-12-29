import "server-only";
import { demoRequest } from "../../../../companion/demo";
export const runtime = "nodejs";
export const maxDuration = 240;
export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  return demoRequest(request, (await params).action);
}
