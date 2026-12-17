import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { PostgresOperationsRepository } from "../src/services/postgres-operations-repository.js";

class QueryRecorder {
  readonly calls: { text: string; values?: unknown[] }[] = [];
  async query(text: string, values?: unknown[]) {
    this.calls.push({ text, values });
    if (text.includes("request_consultation_appointment")) return { rows: [{ id: "appointment-id" }] };
    if (text.includes("customer_cancel_appointment")) return { rows: [{ id: "appointment-id" }] };
    if (text.includes("admin_create_appointment_slot")) return { rows: [{ id: "slot-id" }] };
    return { rows: [] };
  }
}

test("booking and admin mutations call only approved functions with verified actor arguments", async () => {
  const recorder = new QueryRecorder();
  const repository = new PostgresOperationsRepository(recorder as unknown as Pool);

  assert.equal(await repository.bookAppointment("verified-customer", "slot-uuid"), "appointment-id");
  assert.equal(await repository.cancelAppointment("verified-customer", "appointment-id"), "appointment-id");
  assert.equal(await repository.createSlot("verified-admin", "2099-01-01T00:00:00Z", 30), "slot-id");
  await repository.deleteSlot("verified-admin", "slot-uuid");
  await repository.updateAppointmentStatus("verified-admin", "appointment-uuid", "cancelled");
  await repository.updateCustomerStatus("verified-admin", "customer-uuid", "suspended");

  assert.deepEqual(recorder.calls.map(({ text, values }) => ({
    functionCall: text.match(/public\.(\w+)\(/)?.[1], values,
  })), [
    { functionCall: "request_consultation_appointment", values: ["verified-customer", "slot-uuid"] },
    { functionCall: "customer_cancel_appointment", values: ["verified-customer", "appointment-id"] },
    { functionCall: "admin_create_appointment_slot", values: ["verified-admin", "2099-01-01T00:00:00Z", 30] },
    { functionCall: "admin_delete_appointment_slot", values: ["verified-admin", "slot-uuid"] },
    { functionCall: "admin_update_appointment_status", values: ["verified-admin", "appointment-uuid", "cancelled"] },
    { functionCall: "admin_update_customer_status", values: ["verified-admin", "customer-uuid", "suspended"] },
  ]);
  assert.equal(recorder.calls.some(({ text }) => /^\s*(INSERT|UPDATE|DELETE|TRUNCATE)\b/i.test(text)), false);
});

test("dashboard repository statements are SELECT-only and constrain customer reads by authenticated ID", async () => {
  const recorder = new QueryRecorder();
  const repository = new PostgresOperationsRepository(recorder as unknown as Pool);
  await repository.getCustomerDashboard("verified-customer");
  await repository.getAdminDashboard();

  const customerScopedQueries = recorder.calls.filter(({ text }) => text.includes("FROM public.appointments a") && text.includes("WHERE a.customer_id = $1"));
  assert.equal(customerScopedQueries.length, 1);
  assert.deepEqual(customerScopedQueries[0].values, ["verified-customer"]);
  assert.equal(recorder.calls.every(({ text }) => /^\s*SELECT\b/i.test(text)), true);
});
