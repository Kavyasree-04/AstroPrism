import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createHealthRouter } from "./routes/health.routes.js";
import { createCustomerRouter } from "./routes/customer.routes.js";
import { createAdminRouter } from "./routes/admin.routes.js";
import type { AuthRepository } from "./services/auth-repository.js";
import type { AuthService } from "./services/auth.service.js";
import type { OperationsRepository } from "./services/operations-repository.js";

export interface AppDependencies {
  frontendOrigin: string;
  authService: AuthService;
  authRepository: AuthRepository;
  checkDatabaseHealth: () => Promise<boolean>;
  operationsRepository: OperationsRepository;
  secureCookies: boolean;
}

export function createApp(dependencies: AppDependencies) {
  const app = express();

  app.disable("x-powered-by");
  app.use(cors({ origin: dependencies.frontendOrigin, credentials: true }));
  app.use(express.json({ limit: "1mb" }));

  app.use("/api", createHealthRouter(dependencies.checkDatabaseHealth));
  app.use("/api/auth", createAuthRouter({ ...dependencies, cookieSecure: dependencies.secureCookies }));
  app.use("/api/customer", createCustomerRouter(dependencies));
  app.use("/api/admin", createAdminRouter(dependencies));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
