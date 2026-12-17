import "server-only";
import { cookies } from "next/headers";
import type { AccessTokenTtl } from "./token.ts";
import { tokenTtlSeconds } from "./token.ts";
import { clearSessionCookie, readSessionCookie, setSessionCookie } from "./cookie-policy.ts";

export { clearSessionCookie, readSessionCookie, sessionCookieName, sessionCookieOptions, setSessionCookie, type SessionCookieOptions, type SessionCookieStore } from "./cookie-policy.ts";

export async function getSessionToken(): Promise<string | null> {
  return readSessionCookie(await cookies());
}

export async function writeSessionCookie(token: string, tokenTtl: AccessTokenTtl): Promise<void> {
  setSessionCookie(await cookies(), token, tokenTtlSeconds(tokenTtl));
}

export async function removeSessionCookie(): Promise<void> {
  clearSessionCookie(await cookies());
}
