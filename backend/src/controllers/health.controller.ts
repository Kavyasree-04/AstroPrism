import type { RequestHandler } from "express";
import { getHealthStatus } from "../services/health.service.js";

export function createHealthControllers(checkDatabaseHealth: () => Promise<boolean>) {
  const getHealth: RequestHandler = (_request, response) => {
    response.status(200).json(getHealthStatus());
  };

  const getDatabaseHealth: RequestHandler = async (_request, response) => {
    const connected = await checkDatabaseHealth();

    if (!connected) {
      response.status(503).json({
        status: "error",
        database: "unavailable",
        message: "Database health check failed",
      });
      return;
    }

    response.status(200).json({ status: "ok", database: "connected" });
  };

  return { getHealth, getDatabaseHealth };
}
