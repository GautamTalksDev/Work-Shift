const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "";

/**
 * Turn fetch/network errors into a message that tells the user how to start the API.
 */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err);
  const isNetworkError =
    msg === "Failed to fetch" ||
    msg.includes("NetworkError") ||
    msg.includes("ERR_CONNECTION_REFUSED") ||
    msg.includes("Load failed");
  if (isNetworkError && API_URL) {
    return `Can't reach the API at ${API_URL}. In a separate terminal, from the project root (autopilot-mode), run: pnpm dev:api — leave it running, then refresh this page.`;
  }
  return fallback;
}
