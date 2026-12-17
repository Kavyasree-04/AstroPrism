import { env } from "./env.js";
import { Pool } from "pg";

const connectionUrl = new URL(env.DATABASE_URL);

// Keep TLS options in PoolConfig: node-postgres replaces them if SSL options
// such as sslmode or sslrootcert remain in the connection string.
for (const option of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
  connectionUrl.searchParams.delete(option);
}

export const pool = new Pool({
  connectionString: connectionUrl.toString(),
  ssl: { rejectUnauthorized: true },
  enableChannelBinding: true,
  max: 5,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
  statement_timeout: 10_000,
  query_timeout: 12_000,
});

// Idle client errors need a listener so network hiccups don't become uncaught.
// Never log the error object because driver messages can contain connection data.
pool.on("error", () => {
  console.error("An idle PostgreSQL pool client encountered an error.");
});

export async function closeDatabasePool(): Promise<void> {
  await pool.end();
}
