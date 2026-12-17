import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { AppDependencies } from "../app.js";
import { authenticate } from "../middleware/authenticate.js";
import { validateBody } from "../middleware/validate-request.js";
import { AppError } from "../utils/app-error.js";
import { authCookieName } from "../middleware/authenticate.js";
import { customerRegistrationSchema, loginSchema } from "../services/account-validation.js";

export function createAuthRouter(dependencies: AppDependencies & { cookieSecure: boolean }): Router {
  const router = Router();
  router.use((_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });
  const signupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { message: "Too many registration attempts. Try again later." } },
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { message: "Too many sign-in attempts. Try again later." } },
  });
  const requireAuthentication = authenticate(
    dependencies.authService,
    dependencies.authRepository,
  );

  router.post("/register", signupLimiter, requireFrontendOrigin(dependencies.frontendOrigin), validateBody(customerRegistrationSchema), async (request, response, next) => {
    try {
      await dependencies.authService.registerCustomer(request.body);
      // Duplicate and new addresses receive the same status and response body.
      response.status(202).json({
        message: "If registration can be completed, you can sign in with those details.",
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/login", loginLimiter, requireFrontendOrigin(dependencies.frontendOrigin), validateBody(loginSchema), async (request, response, next) => {
    try {
      const result = await dependencies.authService.login(request.body.email, request.body.password);
      response.cookie(authCookieName, result.accessToken, {
        httpOnly: true,
        secure: dependencies.cookieSecure,
        sameSite: "lax",
        path: "/api",
        maxAge: ttlMilliseconds(dependencies.authService.tokenTtl),
      });
      response.status(200).json({
        user: result.user,
        expiresIn: dependencies.authService.tokenTtl,
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/me", requireAuthentication, (request, response, next) => {
    if (!request.authUser) {
      next(new AppError(401, "Authentication is required"));
      return;
    }
    response.status(200).json({ user: request.authUser });
  });

  router.post("/logout", requireFrontendOrigin(dependencies.frontendOrigin), (_request, response) => {
    response.clearCookie(authCookieName, {
      httpOnly: true,
      secure: dependencies.cookieSecure,
      sameSite: "lax",
      path: "/api",
    });
    response.status(204).end();
  });

  return router;
}

export function requireFrontendOrigin(frontendOrigin: string) {
  return (request: import("express").Request, _response: import("express").Response, next: import("express").NextFunction) => {
    if (request.get("origin") !== frontendOrigin) {
      next(new AppError(403, "Request origin is not allowed"));
      return;
    }
    next();
  };
}

function ttlMilliseconds(ttl: string): number {
  const match = ttl.match(/^(\d+)(m)$/);
  if (!match) throw new Error("Unsupported access-token lifetime");
  return Number(match[1]) * 60_000;
}
