import "server-only";
import type { ProviderError } from "./contract";

type ResponseResult = { ok: true; data: unknown } | { ok: false; error: ProviderError };

function statusError(status: number): ProviderError {
  if (status === 401 || status === 403) return "authentication";
  return status === 429 ? "rate_limit" : "upstream";
}

export async function requestJson(
  url: URL,
  headers?: HeadersInit,
  classifyError?: (data: unknown) => ProviderError | undefined,
): Promise<ResponseResult> {
  const signal = AbortSignal.timeout(8000);
  try {
    const response = await fetch(url, { headers, signal, cache: "no-store", redirect: "error" });
    const body = await response.text();
    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      return { ok: false, error: response.ok ? "invalid_response" : statusError(response.status) };
    }
    if (!response.ok) {
      return { ok: false, error: classifyError?.(data) ?? statusError(response.status) };
    }
    return { ok: true, data };
  } catch (cause) {
    const timeout = signal.aborted || (cause instanceof Error && cause.name === "TimeoutError");
    return { ok: false, error: timeout ? "timeout" : "network" };
  }
}
