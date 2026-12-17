import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { AuthError, type AuthUser } from "../auth/types.ts";
import { PostgresAdminRepository } from "./repository.ts";
import { AdminOperationError, AdminOperationsService } from "./service.ts";
import type { AdminOperationsRepository } from "./repository.ts";

const adminId = "4cc455b4-8600-4fa5-ac4f-3b491629d0d7";
const customerId = "1f229cc0-a2f7-4a3a-9f9f-0fc7d93bf873";
const slotId = "a66806f5-c744-4ef4-b9c4-0c909ed02aa1";
const appointmentId = "ee7a61cc-7d0b-433d-b0d0-4018d8b84ab3";

const admin: AuthUser = {
  id: adminId,
  email: "admin@example.com",
  fullName: "Astro Admin",
  role: "admin",
  accountStatus: "active",
};

class QueryRecorder {
  readonly calls: { sql: string; values?: unknown[] }[] = [];

  async query(sql: string, values?: unknown[]) {
    this.calls.push({ sql, values });
    if (sql.includes("admin_create_appointment_slot")) return { rows: [{ id: slotId }] };
    if (sql.includes("FROM public.appointments a")) {
      return { rows: [{
        id: appointmentId,
        status: "pending",
        created_at: new Date("2026-01-03T00:00:00.000Z"),
        customer: { full_name: "Customer", email: "customer@example.com" },
        slot: { starts_at: "2026-02-01T10:00:00.000Z", ends_at: "2026-02-01T10:30:00.000Z" },
        entitlement: { entitlement_type: "introductory_consultation" },
      }] };
    }
    if (sql.includes("FROM public.appointment_slots s")) {
      return { rows: [{ id: slotId, starts_at: new Date("2026-02-02T10:00:00.000Z"), ends_at: new Date("2026-02-02T10:30:00.000Z"), is_available: true, appointments: null }] };
    }
    if (sql.includes("FROM public.users u")) {
      return { rows: [{ id: customerId, email: "customer@example.com", full_name: "Customer", account_status: "active", created_at: new Date("2026-01-01T00:00:00.000Z"), introductoryEntitlementStatus: "available" }] };
    }
    return { rows: [] };
  }
}

class RecordingAdminRepository implements AdminOperationsRepository {
  readonly calls: unknown[][] = [];
  appointmentErrorCode: string | null = null;

  async getDashboard() { this.calls.push(["dashboard"]); return { customers: [], appointments: [], slots: [] }; }
  async listAppointments() { this.calls.push(["appointments"]); return []; }
  async listSlots() { this.calls.push(["slots"]); return []; }
  async listCustomers() { this.calls.push(["customers"]); return []; }
  async createSlot(id: string, startsAt: string, duration: 30 | 60) { this.calls.push(["createSlot", id, startsAt, duration]); return slotId; }
  async deleteSlot(id: string, requestedSlotId: string) { this.calls.push(["deleteSlot", id, requestedSlotId]); }
  async updateAppointmentStatus(id: string, requestedAppointmentId: string, status: "confirmed" | "completed" | "cancelled") {
    this.calls.push(["appointmentStatus", id, requestedAppointmentId, status]);
    if (this.appointmentErrorCode) throw Object.assign(new Error("invalid transition"), { code: this.appointmentErrorCode });
  }
  async updateCustomerStatus(id: string, requestedCustomerId: string, status: "active" | "suspended") {
    this.calls.push(["customerStatus", id, requestedCustomerId, status]);
  }
}

test("admin dashboard reads preserve the existing data shape and serialize dates", async () => {
  const pool = new QueryRecorder();
  const repository = new PostgresAdminRepository(pool as unknown as Pick<Pool, "query">);
  const data = await repository.getDashboard();

  assert.equal(data.customers[0]?.introductoryEntitlementStatus, "available");
  assert.equal(data.customers[0]?.created_at, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(data.appointments[0], {
    id: appointmentId,
    status: "pending",
    created_at: "2026-01-03T00:00:00.000Z",
    customer: { full_name: "Customer", email: "customer@example.com" },
    slot: { starts_at: "2026-02-01T10:00:00.000Z", ends_at: "2026-02-01T10:30:00.000Z" },
    entitlement: { entitlement_type: "introductory_consultation" },
  });
  assert.equal(data.slots[0]?.starts_at, "2026-02-02T10:00:00.000Z");
  assert.equal(data.slots[0]?.appointments, null);
  assert.equal(pool.calls.every(({ sql }) => /^\s*SELECT\b/i.test(sql)), true);
});

test("all admin dashboard SELECT queries return the expected table data without direct writes", async () => {
  const pool = new QueryRecorder();
  const repository = new PostgresAdminRepository(pool as unknown as Pick<Pool, "query">);
  await repository.getDashboard();

  assert.equal(pool.calls.some(({ sql }) => sql.includes("WHERE u.role = 'customer'")), true);
  assert.equal(pool.calls.some(({ sql }) => sql.includes("LEFT JOIN public.consultation_entitlements")), true);
  assert.equal(pool.calls.some(({ sql }) => sql.includes("WHERE s.starts_at >= now()")), true);
  assert.equal(pool.calls.some(({ sql }) => /^\s*(INSERT|UPDATE|DELETE|TRUNCATE)\b/i.test(sql)), false);
});

test("admin mutations invoke only approved functions with the verified admin ID", async () => {
  const pool = new QueryRecorder();
  const repository = new PostgresAdminRepository(pool as unknown as Pick<Pool, "query">);
  await repository.createSlot(adminId, "2099-01-01T10:00:00.000Z", 30);
  await repository.deleteSlot(adminId, slotId);
  await repository.updateAppointmentStatus(adminId, appointmentId, "confirmed");
  await repository.updateCustomerStatus(adminId, customerId, "suspended");

  assert.deepEqual(pool.calls.map(({ sql, values }) => ({ functionName: sql.match(/public\.(\w+)\(/)?.[1], values })), [
    { functionName: "admin_create_appointment_slot", values: [adminId, "2099-01-01T10:00:00.000Z", 30] },
    { functionName: "admin_delete_appointment_slot", values: [adminId, slotId] },
    { functionName: "admin_update_appointment_status", values: [adminId, appointmentId, "confirmed"] },
    { functionName: "admin_update_customer_status", values: [adminId, customerId, "suspended"] },
  ]);
});

test("admin service rejects missing, customer, and suspended sessions before database access", async () => {
  const repository = new RecordingAdminRepository();
  const missing = new AdminOperationsService(repository, async () => { throw new AuthError(401, "Authentication is required."); });
  const customerService = new AdminOperationsService(repository, async () => ({ ...admin, role: "customer" }));
  const suspended = new AdminOperationsService(repository, async () => ({ ...admin, accountStatus: "suspended" }));

  await assert.rejects(missing.getDashboard(), (error: unknown) => error instanceof AuthError && error.status === 401);
  await assert.rejects(customerService.updateCustomerStatus(customerId, "suspended"), (error: unknown) => error instanceof AuthError && error.status === 403);
  await assert.rejects(suspended.createSlot("2099-01-01T10:00:00Z", 30), (error: unknown) => error instanceof AuthError && error.status === 403);
  assert.deepEqual(repository.calls, []);
});

test("slot creation validates future times and 30 or 60 minute durations; deletion uses its approved function", async () => {
  const repository = new RecordingAdminRepository();
  const service = new AdminOperationsService(repository, async () => admin);
  await assert.rejects(service.createSlot("not-a-date", 30), (error: unknown) => error instanceof AdminOperationError && error.status === 400);
  await assert.rejects(service.createSlot("2099-01-01T10:00:00Z", 45), (error: unknown) => error instanceof AdminOperationError && error.status === 400);
  await assert.rejects(service.deleteSlot("bad-id"), (error: unknown) => error instanceof AdminOperationError && error.status === 400);

  const startsAt = "2099-01-01T10:00:00.000Z";
  assert.equal(await service.createSlot(startsAt, 60), slotId);
  await service.deleteSlot(slotId);
  assert.deepEqual(repository.calls, [
    ["createSlot", adminId, startsAt, 60],
    ["deleteSlot", adminId, slotId],
  ]);
});

test("customer status changes support suspension/reactivation and appointment transitions go through the database rule", async () => {
  const repository = new RecordingAdminRepository();
  const service = new AdminOperationsService(repository, async () => admin);
  await service.updateCustomerStatus(customerId, "suspended");
  await service.updateCustomerStatus(customerId, "active");
  await service.updateAppointmentStatus(appointmentId, "confirmed");
  await service.updateAppointmentStatus(appointmentId, "completed");
  await service.updateAppointmentStatus(appointmentId, "cancelled");
  await assert.rejects(service.updateAppointmentStatus(appointmentId, "pending"), (error: unknown) => error instanceof AdminOperationError && error.status === 400);

  assert.deepEqual(repository.calls, [
    ["customerStatus", adminId, customerId, "suspended"],
    ["customerStatus", adminId, customerId, "active"],
    ["appointmentStatus", adminId, appointmentId, "confirmed"],
    ["appointmentStatus", adminId, appointmentId, "completed"],
    ["appointmentStatus", adminId, appointmentId, "cancelled"],
  ]);
});

test("database status-transition errors are returned safely", async () => {
  const repository = new RecordingAdminRepository();
  repository.appointmentErrorCode = "23514";
  const service = new AdminOperationsService(repository, async () => admin);
  await assert.rejects(
    service.updateAppointmentStatus(appointmentId, "completed"),
    (error: unknown) => error instanceof AdminOperationError && error.status === 409 && error.message === "That status change is not allowed.",
  );
});
