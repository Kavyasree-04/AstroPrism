import { createApp } from "./app.js";
import { pool, closeDatabasePool } from "./config/database.js";
import { env } from "./config/env.js";
import { PostgresAuthRepository } from "./services/postgres-auth-repository.js";
import { AuthService } from "./services/auth.service.js";
import { createDatabaseHealthCheck } from "./services/health.service.js";
import { PostgresOperationsRepository } from "./services/postgres-operations-repository.js";

const authRepository = new PostgresAuthRepository(pool);
const authService = new AuthService(authRepository, {
  jwtSecret: env.AUTH_JWT_SECRET,
  tokenTtl: env.JWT_ACCESS_TOKEN_TTL,
});
const app = createApp({
  frontendOrigin: env.FRONTEND_ORIGIN,
  authService,
  authRepository,
  checkDatabaseHealth: createDatabaseHealthCheck(() => pool.query("SELECT 1")),
  operationsRepository: new PostgresOperationsRepository(pool),
  secureCookies: env.NODE_ENV === "production",
});

const server = app.listen(env.PORT, () => {
  console.log(`AstroPrism API listening on port ${env.PORT} (${env.NODE_ENV})`);
});

server.on("error", (error: NodeJS.ErrnoException) => {
  console.error("AstroPrism API could not start:", error.message);
  process.exitCode = 1;
});

let isShuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}; shutting down AstroPrism API.`);

  const forceExitTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 15_000);
  forceExitTimer.unref();

  server.close(async (error) => {
    try {
      await closeDatabasePool();
      if (error) {
        console.error("HTTP server closed with an error during shutdown.");
        process.exitCode = 1;
      } else {
        console.log("AstroPrism API and PostgreSQL pool shut down cleanly.");
      }
    } catch {
      console.error("PostgreSQL pool could not close cleanly.");
      process.exitCode = 1;
    } finally {
      clearTimeout(forceExitTimer);
    }
  });
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
