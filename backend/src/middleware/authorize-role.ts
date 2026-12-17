import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";
import type { UserRole } from "../services/auth-repository.js";

export function authorizeRole(role: UserRole): RequestHandler {
  return (request, _response, next) => {
    if (!request.authUser) {
      next(new AppError(401, "Authentication is required"));
      return;
    }
    if (request.authUser.role !== role) {
      next(new AppError(403, "You are not allowed to access this resource"));
      return;
    }
    next();
  };
}
