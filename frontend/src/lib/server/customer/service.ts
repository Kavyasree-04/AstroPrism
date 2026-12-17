import "server-only";
import { z } from "zod";
import { requireRole } from "../auth/authorization.ts";
import { AuthError, type AuthUser } from "../auth/types.ts";
import type { CustomerOperationsRepository, CustomerDashboardData, CustomerAppointment, CustomerSlot } from "./repository.ts";

const uuidSchema = z.uuid();

export class CustomerOperationError extends Error {
  readonly status: 400 | 403 | 404 | 409 | 500;

  constructor(status: 400 | 403 | 404 | 409 | 500, message: string) {
    super(message);
    this.name = "CustomerOperationError";
    this.status = status;
  }
}

export type CurrentUserReader = () => Promise<AuthUser>;

export class CustomerOperationsService {
  private readonly repository: CustomerOperationsRepository;
  private readonly readCurrentUser: CurrentUserReader;

  constructor(repository: CustomerOperationsRepository, readCurrentUser: CurrentUserReader) {
    this.repository = repository;
    this.readCurrentUser = readCurrentUser;
  }

  async getDashboard(): Promise<CustomerDashboardData> {
    const customer = await this.currentCustomer();
    return this.runDatabaseOperation(() => this.repository.getCustomerDashboard(customer.id));
  }

  async listAppointments(): Promise<CustomerAppointment[]> {
    const customer = await this.currentCustomer();
    return this.runDatabaseOperation(() => this.repository.listCustomerAppointments(customer.id));
  }

  async listAvailableSlots(): Promise<CustomerSlot[]> {
    await this.currentCustomer();
    return this.runDatabaseOperation(() => this.repository.listAvailableSlots());
  }

  async bookAppointment(slotId: unknown): Promise<string> {
    const parsedSlotId = uuidSchema.safeParse(slotId);
    if (!parsedSlotId.success) throw new CustomerOperationError(400, "Choose a valid available appointment time.");
    const customer = await this.currentCustomer();
    return this.runDatabaseOperation(() => this.repository.bookAppointment(customer.id, parsedSlotId.data));
  }

  async cancelAppointment(appointmentId: unknown): Promise<string> {
    const parsedAppointmentId = uuidSchema.safeParse(appointmentId);
    if (!parsedAppointmentId.success) throw new CustomerOperationError(400, "Choose a valid appointment to cancel.");
    const customer = await this.currentCustomer();
    return this.runDatabaseOperation(() => this.repository.cancelAppointment(customer.id, parsedAppointmentId.data));
  }

  private async currentCustomer(): Promise<AuthUser> {
    return requireRole(await this.readCurrentUser(), "customer");
  }

  private async runDatabaseOperation<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof CustomerOperationError || error instanceof AuthError) throw error;
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
      switch (code) {
        case "42501": throw new CustomerOperationError(403, "You are not allowed to perform this operation.");
        case "P0002": throw new CustomerOperationError(404, "The requested record was not found.");
        case "22023": throw new CustomerOperationError(400, "The supplied operation details are invalid.");
        case "23P01": throw new CustomerOperationError(409, "That appointment time overlaps another slot.");
        case "23505": throw new CustomerOperationError(409, "That operation conflicts with an existing record.");
        case "23514": throw new CustomerOperationError(409, "That status change is not allowed.");
        case "P0001": throw new CustomerOperationError(409, "The appointment, slot, or entitlement is no longer available.");
        default: throw new CustomerOperationError(500, "AstroPrism account services are temporarily unavailable. Please try again.");
      }
    }
  }
}
