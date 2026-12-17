import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { AuthError, type AuthUser } from "../auth/types.ts";
import { PostgresCustomerRepository } from "./repository.ts";
import { CustomerOperationError, CustomerOperationsService } from "./service.ts";
import type { CustomerOperationsRepository } from "./repository.ts";

const customerId = "4cc455b4-8600-4fa5-ac4f-3b491629d0d7";
const slotId = "a66806f5-c744-4ef4-b9c4-0c909ed02aa1";
const appointmentId = "ee7a61cc-7d0b-433d-b0d0-4018d8b84ab3";

const customer: AuthUser = {
  id: customerId,
  email: "customer@example.com",
  fullName: "Astro Customer",
  role: "customer",
  accountStatus: "active",
};

class QueryRecorder {
  readonly calls: { sql: string; values?: unknown[] }[] = [];

  async query(sql: string, values?: unknown[]) {
    this.calls.push({ sql, values });
    if (sql.includes("request_consultation_appointment")) return { rows: [{ id: "new-appointment-id" }] };
    if (sql.includes("customer_cancel_appointment")) return { rows: [{ id: appointmentId }] };
    if (sql.includes("FROM public.users")) {
      return { rows: [{ id: customerId, email: customer.email, full_name: customer.fullName, role: "customer", account_status: "active", created_at: new Date("2026-01-01T00:00:00.000Z") }] };
    }
    if (sql.includes("FROM public.consultation_entitlements")) {
      return { rows: [{ entitlement_type: "introductory_consultation", status: "available", allocated_at: new Date("2026-01-02T00:00:00.000Z") }] };
    }
    if (sql.includes("FROM public.appointments a")) {
      return { rows: [{ id: appointmentId, status: "pending", created_at: new Date("2026-01-03T00:00:00.000Z"), slot: { starts_at: "2026-02-01T10:00:00.000Z", ends_at: "2026-02-01T10:30:00.000Z" } }] };
    }
    if (sql.includes("FROM public.appointment_slots")) {
      return { rows: [{ id: slotId, starts_at: new Date("2026-02-02T10:00:00.000Z"), ends_at: new Date("2026-02-02T10:30:00.000Z"), is_available: true }] };
    }
    return { rows: [] };
  }
}

class RecordingCustomerRepository implements CustomerOperationsRepository {
  readonly calls: unknown[][] = [];
  foreignAppointmentId: string | null = null;
  repeatedAppointmentId: string | null = null;

  async getCustomerDashboard(id: string) {
    this.calls.push(["dashboard", id]);
    return { user: null, entitlement: null, appointments: [], availableSlots: [] };
  }
  async listCustomerAppointments(id: string) { this.calls.push(["appointments", id]); return []; }
  async listAvailableSlots() { this.calls.push(["slots"]); return []; }
  async bookAppointment(id: string, requestedSlotId: string) {
    this.calls.push(["book", id, requestedSlotId]);
    return "new-appointment-id";
  }
  async cancelAppointment(id: string, requestedAppointmentId: string) {
    this.calls.push(["cancel", id, requestedAppointmentId]);
    if (requestedAppointmentId === this.foreignAppointmentId) {
      throw Object.assign(new Error("foreign appointment"), { code: "42501" });
    }
    if (requestedAppointmentId === this.repeatedAppointmentId) {
      throw Object.assign(new Error("invalid transition"), { code: "23514" });
    }
    return requestedAppointmentId;
  }
}

test("customer dashboard keeps the Express response shape and serializes dates for the existing UI", async () => {
  const pool = new QueryRecorder();
  const repository = new PostgresCustomerRepository(pool as unknown as Pick<Pool, "query">);
  const data = await repository.getCustomerDashboard(customerId);

  assert.equal(data.user?.id, customerId);
  assert.equal(data.entitlement?.status, "available");
  assert.deepEqual(data.appointments[0], {
    id: appointmentId,
    status: "pending",
    created_at: "2026-01-03T00:00:00.000Z",
    slot: { starts_at: "2026-02-01T10:00:00.000Z", ends_at: "2026-02-01T10:30:00.000Z" },
  });
  assert.deepEqual(data.availableSlots[0], {
    id: slotId,
    starts_at: "2026-02-02T10:00:00.000Z",
    ends_at: "2026-02-02T10:30:00.000Z",
    is_available: true,
  });
});

test("customer reads bind the authenticated customer ID and filter slots to available future times", async () => {
  const pool = new QueryRecorder();
  const repository = new PostgresCustomerRepository(pool as unknown as Pick<Pool, "query">);
  await repository.listCustomerAppointments(customerId);
  await repository.listAvailableSlots();

  const appointmentQuery = pool.calls.find(({ sql }) => sql.includes("FROM public.appointments a"))!;
  assert.match(appointmentQuery.sql, /WHERE a\.customer_id = \$1/);
  assert.deepEqual(appointmentQuery.values, [customerId]);

  const slotQuery = pool.calls.find(({ sql }) => sql.includes("FROM public.appointment_slots"))!;
  assert.match(slotQuery.sql, /WHERE is_available AND starts_at > now\(\)/);
  assert.match(slotQuery.sql, /ORDER BY starts_at ASC/);
});

test("booking and cancellation, including entitlement restoration, use only approved functions with verified identity", async () => {
  const pool = new QueryRecorder();
  const repository = new PostgresCustomerRepository(pool as unknown as Pick<Pool, "query">);
  const service = new CustomerOperationsService(repository, async () => customer);

  assert.equal(await service.bookAppointment(slotId), "new-appointment-id");
  // The approved cancellation function's database trigger restores the linked
  // introductory entitlement and releases the slot atomically.
  assert.equal(await service.cancelAppointment(appointmentId), appointmentId);

  assert.deepEqual(pool.calls.map(({ sql, values }) => ({
    functionName: sql.match(/public\.(\w+)\(/)?.[1],
    values,
  })), [
    { functionName: "request_consultation_appointment", values: [customerId, slotId] },
    { functionName: "customer_cancel_appointment", values: [customerId, appointmentId] },
  ]);
  assert.equal(pool.calls.some(({ sql }) => /^\s*(INSERT|UPDATE|DELETE|TRUNCATE)\b/i.test(sql)), false);
});

test("unauthenticated, suspended, and non-customer identities cannot use customer operations", async () => {
  const repository = new RecordingCustomerRepository();
  const unauthenticated = new CustomerOperationsService(repository, async () => {
    throw new AuthError(401, "Authentication is required.");
  });
  await assert.rejects(unauthenticated.getDashboard(), (error: unknown) => error instanceof AuthError && error.status === 401);

  const suspended = new CustomerOperationsService(repository, async () => ({ ...customer, accountStatus: "suspended" }));
  await assert.rejects(suspended.bookAppointment(slotId), (error: unknown) => error instanceof AuthError && error.status === 403);

  const admin = new CustomerOperationsService(repository, async () => ({ ...customer, role: "admin" }));
  await assert.rejects(admin.listAppointments(), (error: unknown) => error instanceof AuthError && error.status === 403);
  assert.deepEqual(repository.calls, []);
});

test("booking validates the slot ID and derives the customer ID only from the authenticated session", async () => {
  const repository = new RecordingCustomerRepository();
  const service = new CustomerOperationsService(repository, async () => customer);
  await assert.rejects(service.bookAppointment("not-a-slot-id"), (error: unknown) => error instanceof CustomerOperationError && error.status === 400);
  assert.equal(await service.bookAppointment(slotId), "new-appointment-id");
  assert.deepEqual(repository.calls, [["book", customerId, slotId]]);
});

test("foreign and repeated cancellations are rejected by the database function and mapped safely", async () => {
  const repository = new RecordingCustomerRepository();
  const service = new CustomerOperationsService(repository, async () => customer);
  repository.foreignAppointmentId = appointmentId;
  await assert.rejects(
    service.cancelAppointment(appointmentId),
    (error: unknown) => error instanceof CustomerOperationError && error.status === 403,
  );
  repository.foreignAppointmentId = null;
  repository.repeatedAppointmentId = appointmentId;
  await assert.rejects(
    service.cancelAppointment(appointmentId),
    (error: unknown) => error instanceof CustomerOperationError && error.status === 409,
  );
  assert.deepEqual(repository.calls, [["cancel", customerId, appointmentId], ["cancel", customerId, appointmentId]]);
});

test("invalid cancellation identifiers are rejected before any repository access", async () => {
  const repository = new RecordingCustomerRepository();
  const service = new CustomerOperationsService(repository, async () => customer);
  await assert.rejects(service.cancelAppointment("bad-id"), (error: unknown) => error instanceof CustomerOperationError && error.status === 400);
  assert.deepEqual(repository.calls, []);
});
