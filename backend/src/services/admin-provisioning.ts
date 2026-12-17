import type { PoolClient } from "pg";
import { firstAdminProvisionSchema } from "./account-validation.js";
import { hashAccountPassword } from "./password-hash.js";

export class AdminAlreadyProvisionedError extends Error {
  constructor() {
    super("An administrator account already exists; first-admin provisioning is disabled.");
    this.name = "AdminAlreadyProvisionedError";
  }
}

export class ProvisioningPermissionError extends Error {
  constructor() {
    super("Use a neondb_owner connection that can SET ROLE astroprism_schema_owner.");
    this.name = "ProvisioningPermissionError";
  }
}

/** A local, one-time operation. Never call this from an HTTP route. */
export async function provisionFirstAdmin(
  client: Pick<PoolClient, "query">,
  input: unknown,
): Promise<void> {
  const admin = firstAdminProvisionSchema.parse(input);
  const passwordHash = await hashAccountPassword(admin.password);
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const session = await client.query<{ session_user: string }>("SELECT session_user");
    if (session.rows[0]?.session_user !== "neondb_owner") {
      throw new ProvisioningPermissionError();
    }

    // This is a fixed role name, never supplied by the caller. The owner is a
    // member with SET enabled and NOINHERIT, so this grants no lasting access.
    await client.query("SET LOCAL ROLE astroprism_schema_owner");
    const activeRole = await client.query<{ current_user: string }>("SELECT current_user");
    if (activeRole.rows[0]?.current_user !== "astroprism_schema_owner") {
      throw new ProvisioningPermissionError();
    }

    // Serialize this script's executions so two first-admin attempts cannot
    // both observe an empty administrator set.
    await client.query(
      "SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('astroprism:first-admin-provisioning', 0))",
    );
    const existingAdmin = await client.query<{ exists: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM public.users WHERE role = 'admin') AS exists",
    );
    if (existingAdmin.rows[0]?.exists) throw new AdminAlreadyProvisionedError();

    await client.query(
      `INSERT INTO public.users (email, password_hash, full_name, role, account_status)
       VALUES ($1, $2, $3, 'admin', 'active')`,
      [admin.email, passwordHash, admin.fullName],
    );

    await client.query("COMMIT");
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Keep the original safe error; rollback errors may contain driver data.
      }
    }
    throw error;
  }
}
