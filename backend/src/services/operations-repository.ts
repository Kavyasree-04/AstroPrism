export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type CustomerAccountStatus = "active" | "suspended";

export interface OperationsRepository {
  getCustomerDashboard(customerId: string): Promise<Record<string, unknown>>;
  listCustomerAppointments(customerId: string): Promise<Record<string, unknown>[]>;
  listAvailableSlots(): Promise<Record<string, unknown>[]>;
  getAdminDashboard(): Promise<Record<string, unknown>>;
  listAdminAppointments(): Promise<Record<string, unknown>[]>;
  listAdminSlots(): Promise<Record<string, unknown>[]>;
  listCustomers(): Promise<Record<string, unknown>[]>;
  bookAppointment(customerId: string, slotId: string): Promise<string>;
  cancelAppointment(customerId: string, appointmentId: string): Promise<string>;
  createSlot(adminId: string, startsAt: string, durationMinutes: 30 | 60): Promise<string>;
  deleteSlot(adminId: string, slotId: string): Promise<void>;
  updateAppointmentStatus(adminId: string, appointmentId: string, status: Exclude<AppointmentStatus, "pending">): Promise<void>;
  updateCustomerStatus(adminId: string, customerId: string, status: CustomerAccountStatus): Promise<void>;
}
