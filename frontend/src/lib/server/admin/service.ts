import "server-only";
import { z } from "zod";
import { requireRole } from "../auth/authorization.ts";
import { AuthError, type AuthUser } from "../auth/types.ts";
import type { AdminAppointmentRecord, AdminAppointmentStatus, AdminCustomerStatus, AdminDashboardData, AdminOperationsRepository, AdminSlotRecord } from "./repository.ts";

const uuidSchema = z.uuid();
const slotInputSchema = z.object({
  startsAt: z.iso.datetime({ offset: true }).refine((value) => Date.parse(value) > Date.now(), "Slot must be in the future"),
  durationMinutes: z.union([z.literal(30), z.literal(60)]),
}).strict();
const appointmentStatusSchema = z.enum(["confirmed", "completed", "cancelled"]);
const customerStatusSchema = z.enum(["active", "suspended"]);

export class AdminOperationError extends Error {
  readonly status: 400 | 403 | 404 | 409 | 500;

  constructor(status: 400 | 403 | 404 | 409 | 500, message: string) {
    super(message);
    this.name = "AdminOperationError";
    this.status = status;
  }
}

export type CurrentAdminReader = () => Promise<AuthUser>;

export class AdminOperationsService {
  private readonly repository: AdminOperationsRepository;
  private readonly readCurrentUser: CurrentAdminReader;

  constructor(repository: AdminOperationsRepository, readCurrentUser: CurrentAdminReader) {
    this.repository = repository;
    this.readCurrentUser = readCurrentUser;
  }

  async getDashboard(): Promise<AdminDashboardData> {
    await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.getDashboard());
  }

  async listAppointments(): Promise<AdminAppointmentRecord[]> {
    await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.listAppointments());
  }

  async listSlots(): Promise<AdminSlotRecord[]> {
    await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.listSlots());
  }

  async listCustomers(): Promise<AdminDashboardData["customers"]> {
    await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.listCustomers());
  }

  async createSlot(startsAt: unknown, durationMinutes: unknown): Promise<string> {
    const parsed = slotInputSchema.safeParse({ startsAt, durationMinutes });
    if (!parsed.success) throw new AdminOperationError(400, "The appointment time or duration is invalid.");
    const admin = await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.createSlot(admin.id, parsed.data.startsAt, parsed.data.durationMinutes));
  }

  async deleteSlot(slotId: unknown): Promise<void> {
    const parsedId = uuidSchema.safeParse(slotId);
    if (!parsedId.success) throw new AdminOperationError(400, "Invalid appointment time.");
    const admin = await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.deleteSlot(admin.id, parsedId.data));
  }

  async updateAppointmentStatus(appointmentId: unknown, status: unknown): Promise<void> {
    const parsedId = uuidSchema.safeParse(appointmentId);
    if (!parsedId.success) throw new AdminOperationError(400, "Invalid appointment.");
    const parsedStatus = appointmentStatusSchema.safeParse(status);
    if (!parsedStatus.success) throw new AdminOperationError(400, "Unsupported appointment status.");
    const admin = await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.updateAppointmentStatus(admin.id, parsedId.data, parsedStatus.data as Exclude<AdminAppointmentStatus, "pending">));
  }

  async updateCustomerStatus(customerId: unknown, status: unknown): Promise<void> {
    const parsedId = uuidSchema.safeParse(customerId);
    if (!parsedId.success) throw new AdminOperationError(400, "Invalid customer account.");
    const parsedStatus = customerStatusSchema.safeParse(status);
    if (!parsedStatus.success) throw new AdminOperationError(400, "Unsupported account status.");
    const admin = await this.currentAdmin();
    return this.runDatabaseOperation(() => this.repository.updateCustomerStatus(admin.id, parsedId.data, parsedStatus.data as AdminCustomerStatus));
  }

  private async currentAdmin(): Promise<AuthUser> {
    return requireRole(await this.readCurrentUser(), "admin");
  }

  private async runDatabaseOperation<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof AdminOperationError || error instanceof AuthError) throw error;
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
      switch (code) {
        case "42501": throw new AdminOperationError(403, "You are not allowed to perform this operation.");
        case "P0002": throw new AdminOperationError(404, "The requested record was not found.");
        case "22023": throw new AdminOperationError(400, "The supplied operation details are invalid.");
        case "23P01": throw new AdminOperationError(409, "That appointment time overlaps another slot.");
        case "23505": throw new AdminOperationError(409, "That operation conflicts with an existing record.");
        case "23514": throw new AdminOperationError(409, "That status change is not allowed.");
        case "P0001": throw new AdminOperationError(409, "The appointment, slot, or entitlement is no longer available.");
        default: throw new AdminOperationError(500, "AstroPrism account services are temporarily unavailable. Please try again.");
      }
    }
  }
}
