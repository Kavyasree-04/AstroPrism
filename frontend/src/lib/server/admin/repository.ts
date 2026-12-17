import "server-only";
import type { Pool } from "pg";
import { getDatabasePool } from "../db.ts";

export type AdminAppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type AdminCustomerStatus = "active" | "suspended";

export interface AdminCustomerRecord {
  id: string;
  email: string;
  full_name: string;
  account_status: AdminCustomerStatus;
  created_at: string;
  introductoryEntitlementStatus: "available" | "reserved" | "redeemed" | null;
}

export interface AdminAppointmentRecord {
  id: string;
  status: AdminAppointmentStatus;
  created_at: string;
  customer: { full_name: string; email: string };
  slot: { starts_at: string; ends_at: string };
  entitlement: { entitlement_type: "introductory_consultation" | null } | null;
}

export interface AdminSlotRecord {
  id: string;
  starts_at: string;
  ends_at: string;
  is_available: boolean;
  appointments: { status: AdminAppointmentStatus } | null;
}

export interface AdminDashboardData {
  customers: AdminCustomerRecord[];
  appointments: AdminAppointmentRecord[];
  slots: AdminSlotRecord[];
}

export interface AdminOperationsRepository {
  getDashboard(): Promise<AdminDashboardData>;
  listAppointments(): Promise<AdminAppointmentRecord[]>;
  listSlots(): Promise<AdminSlotRecord[]>;
  listCustomers(): Promise<AdminCustomerRecord[]>;
  createSlot(adminId: string, startsAt: string, durationMinutes: 30 | 60): Promise<string>;
  deleteSlot(adminId: string, slotId: string): Promise<void>;
  updateAppointmentStatus(adminId: string, appointmentId: string, status: Exclude<AdminAppointmentStatus, "pending">): Promise<void>;
  updateCustomerStatus(adminId: string, customerId: string, status: AdminCustomerStatus): Promise<void>;
}

interface IdRow { id: string }
interface CustomerRow extends Omit<AdminCustomerRecord, "created_at"> { created_at: Date | string }
interface AppointmentRow extends Omit<AdminAppointmentRecord, "created_at"> { created_at: Date | string }

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export class PostgresAdminRepository implements AdminOperationsRepository {
  private readonly pool: Pick<Pool, "query">;

  constructor(pool: Pick<Pool, "query"> = getDatabasePool()) {
    this.pool = pool;
  }

  async getDashboard(): Promise<AdminDashboardData> {
    const [customers, appointments, slots] = await Promise.all([
      this.listCustomers(),
      this.listAppointments(),
      this.listSlots(),
    ]);
    return { customers, appointments, slots };
  }

  async listAppointments(): Promise<AdminAppointmentRecord[]> {
    const result = await this.pool.query<AppointmentRow>(
      `SELECT a.id, a.status, a.created_at,
              json_build_object('full_name', u.full_name, 'email', u.email) AS customer,
              json_build_object('starts_at', s.starts_at, 'ends_at', s.ends_at) AS slot,
              json_build_object('entitlement_type', e.entitlement_type) AS entitlement
       FROM public.appointments a
       JOIN public.users u ON u.id = a.customer_id
       JOIN public.appointment_slots s ON s.id = a.slot_id
       LEFT JOIN public.consultation_entitlements e
         ON e.customer_id = a.customer_id AND e.appointment_id = a.id
       ORDER BY a.created_at DESC`,
    );
    return result.rows.map((row) => ({ ...row, created_at: toIsoString(row.created_at) }));
  }

  async listSlots(): Promise<AdminSlotRecord[]> {
    const result = await this.pool.query<AdminSlotRecord>(
      `SELECT s.id, s.starts_at, s.ends_at, s.is_available,
              CASE WHEN a.id IS NULL THEN NULL ELSE json_build_object('status', a.status) END AS appointments
       FROM public.appointment_slots s
       LEFT JOIN public.appointments a ON a.slot_id = s.id AND a.status <> 'cancelled'
       WHERE s.starts_at >= now()
       ORDER BY s.starts_at ASC`,
    );
    return result.rows.map((row) => ({
      ...row,
      starts_at: toIsoString(row.starts_at),
      ends_at: toIsoString(row.ends_at),
    }));
  }

  async listCustomers(): Promise<AdminCustomerRecord[]> {
    const result = await this.pool.query<CustomerRow>(
      `SELECT u.id, u.email, u.full_name, u.account_status, u.created_at,
              e.status AS "introductoryEntitlementStatus"
       FROM public.users u
       LEFT JOIN public.consultation_entitlements e ON e.customer_id = u.id
       WHERE u.role = 'customer'
       ORDER BY u.created_at DESC`,
    );
    return result.rows.map((row) => ({ ...row, created_at: toIsoString(row.created_at) }));
  }

  async createSlot(adminId: string, startsAt: string, durationMinutes: 30 | 60): Promise<string> {
    const result = await this.pool.query<IdRow>(
      "SELECT public.admin_create_appointment_slot($1, $2::timestamptz, $3) AS id",
      [adminId, startsAt, durationMinutes],
    );
    const id = result.rows[0]?.id;
    if (!id) throw new Error("Slot function returned no slot ID.");
    return id;
  }

  async deleteSlot(adminId: string, slotId: string): Promise<void> {
    await this.pool.query("SELECT public.admin_delete_appointment_slot($1, $2)", [adminId, slotId]);
  }

  async updateAppointmentStatus(
    adminId: string,
    appointmentId: string,
    status: Exclude<AdminAppointmentStatus, "pending">,
  ): Promise<void> {
    await this.pool.query(
      "SELECT public.admin_update_appointment_status($1, $2, $3)",
      [adminId, appointmentId, status],
    );
  }

  async updateCustomerStatus(adminId: string, customerId: string, status: AdminCustomerStatus): Promise<void> {
    await this.pool.query(
      "SELECT public.admin_update_customer_status($1, $2, $3)",
      [adminId, customerId, status],
    );
  }
}
