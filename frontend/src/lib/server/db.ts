import "server-only";
import { Pool } from "pg";

const globalForDatabase = globalThis as typeof globalThis & {
  astroprismPostgresPool?: Pool;
};

/** Return the shared server-side pool, creating it lazily when first needed. */
export function getDatabasePool(): Pool {
  if (globalForDatabase.astroprismPostgresPool) {
    return globalForDatabase.astroprismPostgresPool;
  }

  const configuredUrl = process.env.DATABASE_URL?.trim();
  if (!configuredUrl) {
    throw new Error("DATABASE_URL is required for database access.");
  }

  let connectionUrl: URL;
  try {
    connectionUrl = new URL(configuredUrl);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  if (connectionUrl.protocol !== "postgres:" && connectionUrl.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL must use the PostgreSQL protocol.");
  }

  // Keep TLS settings explicit so libpq URL parameters cannot override them.
  for (const option of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    connectionUrl.searchParams.delete(option);
  }

  const pool = new Pool({
    connectionString: connectionUrl.toString(),
    ssl: { rejectUnauthorized: true },
    enableChannelBinding: true,
    // A small per-instance pool is appropriate for short-lived Next.js
    // functions; use Neon’s pooled connection URL in deployed environments.
    max: 1,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    statement_timeout: 10_000,
    query_timeout: 12_000,
  });

  // Do not log driver errors: their messages can include connection details.
  pool.on("error", () => {
    console.error("An idle PostgreSQL pool client encountered an error.");
  });

  globalForDatabase.astroprismPostgresPool = pool;
  return pool;
}
