import "server-only";

export function isSameOriginRequest(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return (parsedOrigin.protocol === "http:" || parsedOrigin.protocol === "https:")
      && parsedOrigin.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}
