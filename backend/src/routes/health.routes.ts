import { Router } from "express";
import { createHealthControllers } from "../controllers/health.controller.js";

export function createHealthRouter(checkDatabaseHealth: () => Promise<boolean>) {
  const healthRouter = Router();
  const controllers = createHealthControllers(checkDatabaseHealth);

  healthRouter.get("/health", controllers.getHealth);
  healthRouter.get("/health/db", controllers.getDatabaseHealth);
  return healthRouter;
}
