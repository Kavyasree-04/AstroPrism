import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcrypt";
import type { PoolClient, QueryResult } from "pg";
import { AdminAlreadyProvisionedError, ProvisioningPermissionError, provisionFirstAdmin } from "../src/services/admin-provisioning.js";

type QueryRecord = { sql: string; values?: unknown[] };

class FakeProvisioningClient {
  readonly calls: QueryRecord[] = [];
  adminExists = false;
  sessionUser = "neondb_owner";
  currentUser = "astroprism_schema_owner";
  insertError: Error | undefined;

  async query<Row extends import("pg").QueryResultRow = import("pg").QueryResultRow>(
    sql: string,
    values?: unknown[],
  ): Promise<QueryResult<Row>> {
    this.calls.push({ sql, values });
    const normalized = sql.replace(/\s+/g, " ").trim().toLowerCase();
    if (normalized === "select session_user") {
      return { rows: [{ session_user: this.sessionUser }] as unknown as Row[], command: "SELECT", rowCount: 1, oid: 0, fields: [] };
    }
    if (normalized === "select current_user") {
      return { rows: [{ current_user: this.currentUser }] as unknown as Row[], command: "SELECT", rowCount: 1, oid: 0, fields: [] };
    }
    if (normalized.includes("select exists (select 1 from public.users where role = 'admin')")) {
      return { rows: [{ exists: this.adminExists }] as unknown as Row[], command: "SELECT", rowCount: 1, oid: 0, fields: [] };
    }
    if (normalized.startsWith("insert into public.users")) {
      if (this.insertError) throw this.insertError;
      return { rows: [] as Row[], command: "INSERT", rowCount: 1, oid: 0, fields: [] };
    }
    return { rows: [] as Row[], command: "OK", rowCount: 0, oid: 0, fields: [] };
  }
}

function asPoolClient(client: FakeProvisioningClient): Pick<PoolClient, "query"> {
  return client as unknown as Pick<PoolClient, "query">;
}

const validInput = {
  fullName: "  Astro Prism Admin  ",
  email: "  ADMIN@EXAMPLE.COM  ",
  password: "a-secure-test-password",
};

test("first-admin provisioning normalizes input and stores only a bcrypt hash via schema-owner role", async () => {
  const client = new FakeProvisioningClient();

  await provisionFirstAdmin(asPoolClient(client), validInput);

  const statements = client.calls.map(({ sql }) => sql.replace(/\s+/g, " ").trim());
  assert.deepEqual(statements, [
    "BEGIN",
    "SELECT session_user",
    "SET LOCAL ROLE astroprism_schema_owner",
    "SELECT current_user",
    "SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('astroprism:first-admin-provisioning', 0))",
    "SELECT EXISTS (SELECT 1 FROM public.users WHERE role = 'admin') AS exists",
    "INSERT INTO public.users (email, password_hash, full_name, role, account_status) VALUES ($1, $2, $3, 'admin', 'active')",
    "COMMIT",
  ]);

  const insert = client.calls.find(({ sql }) => sql.toLowerCase().includes("insert into public.users"));
  assert.deepEqual(insert?.values?.[0], "admin@example.com");
  assert.deepEqual(insert?.values?.[2], "Astro Prism Admin");
  assert.equal(insert?.values?.[3], undefined);
  assert.equal(typeof insert?.values?.[1], "string");
  assert.notEqual(insert?.values?.[1], validInput.password);
  assert.equal(await bcrypt.compare(validInput.password, insert?.values?.[1] as string), true);
  assert.match(insert?.sql ?? "", /'admin', 'active'/);
});

test("provisioning refuses an existing admin and rolls back without inserting", async () => {
  const client = new FakeProvisioningClient();
  client.adminExists = true;

  await assert.rejects(
    provisionFirstAdmin(asPoolClient(client), validInput),
    AdminAlreadyProvisionedError,
  );
  assert.equal(client.calls.some(({ sql }) => sql.toLowerCase().includes("insert into public.users")), false);
  assert.equal(client.calls.at(-1)?.sql, "ROLLBACK");
});

test("provisioning refuses runtime credentials and never starts an insert", async () => {
  const client = new FakeProvisioningClient();
  client.sessionUser = "astroprism_runtime";

  await assert.rejects(
    provisionFirstAdmin(asPoolClient(client), validInput),
    ProvisioningPermissionError,
  );
  assert.equal(client.calls.some(({ sql }) => sql.toLowerCase().includes("insert into public.users")), false);
  assert.equal(client.calls.at(-1)?.sql, "ROLLBACK");
});

test("provisioning strictly rejects role input and invalid account fields before database access", async () => {
  const client = new FakeProvisioningClient();

  await assert.rejects(provisionFirstAdmin(asPoolClient(client), { ...validInput, role: "admin" }));
  await assert.rejects(provisionFirstAdmin(asPoolClient(client), { ...validInput, password: "short" }));
  await assert.rejects(provisionFirstAdmin(asPoolClient(client), { ...validInput, password: "é".repeat(37) }));
  await assert.rejects(provisionFirstAdmin(asPoolClient(client), { ...validInput, fullName: "x" }));
  await assert.rejects(provisionFirstAdmin(asPoolClient(client), { ...validInput, email: "not-an-email" }));
  assert.equal(client.calls.length, 0);
});

test("a failed insert rolls back the full provisioning transaction", async () => {
  const client = new FakeProvisioningClient();
  client.insertError = Object.assign(new Error("mock insert failure"), { code: "42501" });

  await assert.rejects(provisionFirstAdmin(asPoolClient(client), validInput));
  assert.equal(client.calls.at(-1)?.sql, "ROLLBACK");
});
