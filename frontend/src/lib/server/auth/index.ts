import "server-only";
import { getDatabasePool } from "../db.ts";
import { PostgresAuthRepository } from "./repository.ts";
import { AuthService } from "./service.ts";
import { getAuthConfiguration } from "./token.ts";
import { AuthError, type AuthUser, type UserRole } from "./types.ts";
import { getSessionToken } from "./session-cookie.ts";

export { AuthError, type AuthUser, type UserRole };
export { emailSchema, fullNameSchema, passwordSchema, parseLoginInput, parseRegistrationInput } from "./validation.ts";
export { assertSameOriginRequest } from "./same-origin.ts";
export { isSameOriginRequest } from "./origin-policy.ts";
export { requireRole } from "./authorization.ts";
export {
  clearSessionCookie,
  readSessionCookie,
  removeSessionCookie,
  sessionCookieName,
  sessionCookieOptions,
  setSessionCookie,
  writeSessionCookie,
} from "./session-cookie.ts";
export { signAccessToken, tokenTtlSeconds, verifyAccessToken, type AccessTokenTtl } from "./token.ts";
export { hashAccountPassword, verifyAccountPassword } from "./password.ts";
export { PostgresAuthRepository } from "./repository.ts";

export function createAuthService(repository = new PostgresAuthRepository(getDatabasePool())): AuthService {
  return new AuthService(repository, getAuthConfiguration());
}

export async function getCurrentUser(): Promise<AuthUser> {
  const token = await getSessionToken();
  if (!token) throw new AuthError(401, "Authentication is required.");
  return createAuthService().getCurrentUserFromToken(token);
}

