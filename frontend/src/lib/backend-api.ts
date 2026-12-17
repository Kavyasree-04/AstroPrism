import "server-only";

import { cookies } from "next/headers";

export const sessionCookieName = "astroprism_session";

export type BackendUser = {
  id: string;
  email: string;
  fullName: string;
  role: "customer" | "admin";
  accountStatus: "active" | "suspended";
};

export class BackendApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "BackendApiError";
  }
}

/** Server-only API request. Only the AstroPrism session cookie is forwarded. */
export async function backendFetch(path: string, init: RequestInit = {}) {
  const isDevelopment = process.env.NODE_ENV !== "production";
  const baseUrl = process.env.BACKEND_API_URL ?? (isDevelopment ? "http://localhost:4000" : undefined);
  const origin = process.env.FRONTEND_ORIGIN ?? (isDevelopment ? "http://localhost:3000" : undefined);
  if (!baseUrl || !origin) {
    throw new Error("Backend API configuration is missing");
  }

  const cookieStore = await cookies();
  const session = cookieStore.get(sessionCookieName)?.value;
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Origin", origin);
  if (session) headers.set("Cookie", `${sessionCookieName}=${encodeURIComponent(session)}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const normalizedPath = path.startsWith("/") ? path.slice(1) : path;
  try {
    return await fetch(new URL(normalizedPath, normalizedBase), {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new BackendApiError(503, "AstroPrism account services are temporarily unavailable.");
  }
}

export async function readBackendError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: { message?: unknown } };
    if (typeof body.error?.message === "string") return body.error.message;
  } catch {
    // Keep the UI response generic if the API returned a non-JSON error.
  }
  return fallback;
}

export async function getCurrentUser(): Promise<BackendUser> {
  const response = await backendFetch("/api/auth/me");
  if (!response.ok) {
    throw new BackendApiError(response.status, await readBackendError(response, "Could not verify the current session."));
  }
  const body = (await response.json()) as { user: BackendUser };
  return body.user;
}
