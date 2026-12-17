import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";
import type { AuthRepository } from "../services/auth-repository.js";
import type { AuthService } from "../services/auth.service.js";

export const authCookieName = "astroprism_session";

function getCookie(request: Parameters<RequestHandler>[0], name: string): string | undefined {
  const cookieHeader = request.get("cookie");
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(separator + 1).trim()); }
    catch { return undefined; }
  }
  return undefined;
}

export function authenticate(
  authService: AuthService,
  authRepository: AuthRepository,
): RequestHandler {
  return async (request, _response, next) => {
    const token = getCookie(request, authCookieName);
    if (!token) {
      next(new AppError(401, "Authentication is required"));
      return;
    }

    try {
      const userId = authService.verifyAccessToken(token);
      const user = await authRepository.findUserById(userId);
      if (!user) throw new AppError(401, "Authentication is required");
      if (user.accountStatus !== "active") throw new AppError(403, "This account is not active");
      request.authUser = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
