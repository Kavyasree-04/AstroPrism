import type { Pool } from "pg";
import type { OperationsRepository, AppointmentStatus, CustomerAccountStatus } from "./operations-repository.js";

interface IdRow { id: string }

export class PostgresOperationsRepository implements OperationsRepository {
  constructor(private readonly pool: Pool) {}

  async getCustomerDashboard(customerId: string): Promise<Record<string, unknown>> {
    const [user, entitlement, appointments, availableSlots] = await Promise.all([
      this.pool.query(
        `SELECT id, email, full_name, role, account_status, created_at
         FROM public.users WHERE id = $1 AND role = 'customer' LIMIT 1`,
        [customerId],
      ),
      this.pool.query(
        `SELECT entitlement_type, status, allocated_at
         FROM public.consultation_entitlements WHERE customer_id = $1 LIMIT 1`,
        [customerId],
      ),
      this.listCustomerAppointments(customerId),
      this.listAvailableSlots(),
    ]);
    return {
      user: user.rows[0] ?? null,
      entitlement: entitlement.rows[0] ?? null,
      appointments,
      availableSlots,
    };
  }

  async listCustomerAppointments(customerId: string): Promise<Record<string, unknown>[]> {
    const result = await this.pool.query(
      `SELECT a.id, a.status, a.created_at,
              json_build_object('starts_at', s.starts_at, 'ends_at', s.ends_at) AS slot
       FROM public.appointments a
       JOIN public.appointment_slots s ON s.id = a.slot_id
       WHERE a.customer_id = $1
       ORDER BY a.created_at DESC`,
      [customerId],
    );
    return result.rows;
  }

  async listAvailableSlots(): Promise<Record<string, unknown>[]> {
    const result = await this.pool.query(
      `SELECT id, starts_at, ends_at, is_available
       FROM public.appointment_slots
       WHERE is_available AND starts_at > now()
       ORDER BY starts_at ASC`,
    );
    return result.rows;
  }

  async getAdminDashboard(): Promise<Record<string, unknown>> {
    const [customers, appointments, slots] = await Promise.all([
      this.listCustomers(), this.listAdminAppointments(), this.listAdminSlots(),
    ]);
    return { customers, appointments, slots };
  }

  async listAdminAppointments(): Promise<Record<string, unknown>[]> {
    const result = await this.pool.query(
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
    return result.rows;
  }

  async listAdminSlots(): Promise<Record<string, unknown>[]> {
    const result = await this.pool.query(
      `SELECT s.id, s.starts_at, s.ends_at, s.is_available,
              CASE WHEN a.id IS NULL THEN NULL ELSE json_build_object('status', a.status) END AS appointments
       FROM public.appointment_slots s
       LEFT JOIN public.appointments a ON a.slot_id = s.id AND a.status <> 'cancelled'
       WHERE s.starts_at >= now()
       ORDER BY s.starts_at ASC`,
    );
    return result.rows;
  }

  async listCustomers(): Promise<Record<string, unknown>[]> {
    const result = await this.pool.query(
      `SELECT u.id, u.email, u.full_name, u.account_status, u.created_at,
              e.status AS "introductoryEntitlementStatus"
       FROM public.users u
       LEFT JOIN public.consultation_entitlements e ON e.customer_id = u.id
       WHERE u.role = 'customer'
       ORDER BY u.created_at DESC`,
    );
    return result.rows;
  }

  async bookAppointment(customerId: string, slotId: string): Promise<string> {
    const result = await this.pool.query<IdRow>(
      `SELECT public.request_consultation_appointment($1, $2) AS id`,
      [customerId, slotId],
    );
    const id = result.rows[0]?.id;
    if (!id) throw new Error("Booking function returned no appointment ID");
    return id;
  }

  async cancelAppointment(customerId: string, appointmentId: string): Promise<string> {
    const result = await this.pool.query<IdRow>(
      `SELECT public.customer_cancel_appointment($1, $2) AS id`,
      [customerId, appointmentId],
    );
    const id = result.rows[0]?.id;
    if (!id) throw new Error("Cancellation function returned no appointment ID");
    return id;
  }

  async createSlot(adminId: string, startsAt: string, durationMinutes: 30 | 60): Promise<string> {
    const result = await this.pool.query<IdRow>(
      `SELECT public.admin_create_appointment_slot($1, $2::timestamptz, $3) AS id`,
      [adminId, startsAt, durationMinutes],
    );
    const id = result.rows[0]?.id;
    if (!id) throw new Error("Slot function returned no slot ID");
    return id;
  }

  async deleteSlot(adminId: string, slotId: string): Promise<void> {
    await this.pool.query(`SELECT public.admin_delete_appointment_slot($1, $2)`, [adminId, slotId]);
  }

  async updateAppointmentStatus(
    adminId: string,
    appointmentId: string,
    status: Exclude<AppointmentStatus, "pending">,
  ): Promise<void> {
    await this.pool.query(`SELECT public.admin_update_appointment_status($1, $2, $3)`, [adminId, appointmentId, status]);
  }

  async updateCustomerStatus(
    adminId: string,
    customerId: string,
    status: CustomerAccountStatus,
  ): Promise<void> {
    await this.pool.query(`SELECT public.admin_update_customer_status($1, $2, $3)`, [adminId, customerId, status]);
  }
}
