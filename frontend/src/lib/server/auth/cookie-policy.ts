import "server-only";

export const sessionCookieName = "astroprism_session";

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
}

export interface SessionCookieStore {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options: SessionCookieOptions): unknown;
}

export function sessionCookieOptions(maxAge: number, production = process.env.NODE_ENV === "production"): SessionCookieOptions {
  return { httpOnly: true, secure: production, sameSite: "lax", path: "/", maxAge };
}

export function readSessionCookie(store: SessionCookieStore): string | null {
  return store.get(sessionCookieName)?.value ?? null;
}

export function setSessionCookie(store: SessionCookieStore, token: string, maxAge: number): void {
  store.set(sessionCookieName, token, sessionCookieOptions(maxAge));
}

export function clearSessionCookie(store: SessionCookieStore): void {
  store.set(sessionCookieName, "", sessionCookieOptions(0));
}
