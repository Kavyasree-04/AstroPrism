import "server-only";
import type { Pool } from "pg";
import { getDatabasePool } from "../db.ts";

export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type EntitlementStatus = "available" | "reserved" | "redeemed";

export interface CustomerSlot {
  id: string;
  starts_at: string;
  ends_at: string;
  is_available: boolean;
}

export interface CustomerAppointment {
  id: string;
  status: AppointmentStatus;
  created_at: string;
  slot: { starts_at: string; ends_at: string } | null;
}

export interface CustomerDashboardData {
  user: {
    id: string;
    email: string;
    full_name: string;
    role: "customer";
    account_status: "active" | "suspended";
    created_at: string;
  } | null;
  entitlement: {
    entitlement_type: string;
    status: EntitlementStatus;
    allocated_at: string;
  } | null;
  appointments: CustomerAppointment[];
  availableSlots: CustomerSlot[];
}

export interface CustomerOperationsRepository {
  getCustomerDashboard(customerId: string): Promise<CustomerDashboardData>;
  listCustomerAppointments(customerId: string): Promise<CustomerAppointment[]>;
  listAvailableSlots(): Promise<CustomerSlot[]>;
  bookAppointment(customerId: string, slotId: string): Promise<string>;
  cancelAppointment(customerId: string, appointmentId: string): Promise<string>;
}

interface IdRow { id: string }
interface UserRow extends Omit<NonNullable<CustomerDashboardData["user"]>, "created_at"> { created_at: Date | string }
interface EntitlementRow extends Omit<NonNullable<CustomerDashboardData["entitlement"]>, "allocated_at"> { allocated_at: Date | string }
interface SlotRow extends Omit<CustomerSlot, "starts_at" | "ends_at"> { starts_at: Date | string; ends_at: Date | string }
interface AppointmentRow extends Omit<CustomerAppointment, "created_at" | "slot"> {
  created_at: Date | string;
  slot: { starts_at: string | Date; ends_at: string | Date } | null;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toAppointment(row: AppointmentRow): CustomerAppointment {
  return {
    id: row.id,
    status: row.status,
    created_at: toIsoString(row.created_at),
    slot: row.slot ? {
      starts_at: toIsoString(row.slot.starts_at),
      ends_at: toIsoString(row.slot.ends_at),
    } : null,
  };
}

function toSlot(row: SlotRow): CustomerSlot {
  return { ...row, starts_at: toIsoString(row.starts_at), ends_at: toIsoString(row.ends_at) };
}

export class PostgresCustomerRepository implements CustomerOperationsRepository {
  private readonly pool: Pick<Pool, "query">;

  constructor(pool: Pick<Pool, "query"> = getDatabasePool()) {
    this.pool = pool;
  }

  async getCustomerDashboard(customerId: string): Promise<CustomerDashboardData> {
    const [user, entitlement, appointments, availableSlots] = await Promise.all([
      this.pool.query<UserRow>(
        `SELECT id, email, full_name, role, account_status, created_at
         FROM public.users
         WHERE id = $1 AND role = 'customer'
         LIMIT 1`,
        [customerId],
      ),
      this.pool.query<EntitlementRow>(
        `SELECT entitlement_type, status, allocated_at
         FROM public.consultation_entitlements
         WHERE customer_id = $1
         LIMIT 1`,
        [customerId],
      ),
      this.listCustomerAppointments(customerId),
      this.listAvailableSlots(),
    ]);
    const userRow = user.rows[0];
    const entitlementRow = entitlement.rows[0];
    return {
      user: userRow ? { ...userRow, created_at: toIsoString(userRow.created_at) } : null,
      entitlement: entitlementRow ? { ...entitlementRow, allocated_at: toIsoString(entitlementRow.allocated_at) } : null,
      appointments,
      availableSlots,
    };
  }

  async listCustomerAppointments(customerId: string): Promise<CustomerAppointment[]> {
    const result = await this.pool.query<AppointmentRow>(
      `SELECT a.id, a.status, a.created_at,
              json_build_object('starts_at', s.starts_at, 'ends_at', s.ends_at) AS slot
       FROM public.appointments a
       JOIN public.appointment_slots s ON s.id = a.slot_id
       WHERE a.customer_id = $1
       ORDER BY a.created_at DESC`,
      [customerId],
    );
    return result.rows.map(toAppointment);
  }

  async listAvailableSlots(): Promise<CustomerSlot[]> {
    const result = await this.pool.query<SlotRow>(
      `SELECT id, starts_at, ends_at, is_available
       FROM public.appointment_slots
       WHERE is_available AND starts_at > now()
       ORDER BY starts_at ASC`,
    );
    return result.rows.map(toSlot);
  }

  async bookAppointment(customerId: string, slotId: string): Promise<string> {
    const result = await this.pool.query<IdRow>(
      "SELECT public.request_consultation_appointment($1, $2) AS id",
      [customerId, slotId],
    );
    const appointmentId = result.rows[0]?.id;
    if (!appointmentId) throw new Error("Booking function returned no appointment ID.");
    return appointmentId;
  }

  async cancelAppointment(customerId: string, appointmentId: string): Promise<string> {
    const result = await this.pool.query<IdRow>(
      "SELECT public.customer_cancel_appointment($1, $2) AS id",
      [customerId, appointmentId],
    );
    const cancelledId = result.rows[0]?.id;
    if (!cancelledId) throw new Error("Cancellation function returned no appointment ID.");
    return cancelledId;
  }
}
