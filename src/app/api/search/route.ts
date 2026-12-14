import { handleContent } from "@/server/feed/handler";
import { parseSearch } from "@/server/feed/request";

export function GET(request: Request) {
  return handleContent(request, parseSearch);
}
