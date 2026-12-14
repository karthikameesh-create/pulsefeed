import { handleContent } from "@/server/feed/handler";
import { parseRequest } from "@/server/feed/request";

export function GET(request: Request) {
  return handleContent(request, parseRequest);
}
