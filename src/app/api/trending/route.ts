import { json } from "@/server/feed/handler";
import { aggregateTrending } from "@/server/feed/trending";

export async function GET(request: Request) {
  const url = request.url;
  try {
    if (new URL(url).searchParams.size) return json({ status: "error", error: "invalid_request" }, 400);
    const result = await aggregateTrending();
    return json(result, result.status === "error" ? 503 : 200);
  } catch {
    return json({ status: "error", error: "internal" }, 500);
  }
}
