import "server-only";
import { AuthError, type AuthUser, type UserRole } from "./types.ts";

export function requireRole(user: AuthUser, role: UserRole): AuthUser {
  if (user.accountStatus !== "active") throw new AuthError(403, "This account is not active.");
  if (user.role !== role) throw new AuthError(403, "You are not allowed to access this resource.");
  return user;
}
