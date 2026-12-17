import "server-only";
import { getDatabasePool } from "../db.ts";
import { getCurrentUser } from "../auth/index.ts";
import { PostgresCustomerRepository } from "./repository.ts";
import { CustomerOperationsService } from "./service.ts";

export { CustomerOperationError, CustomerOperationsService } from "./service.ts";
export { PostgresCustomerRepository } from "./repository.ts";
export type { CustomerAppointment, CustomerDashboardData, CustomerSlot } from "./repository.ts";

export function createCustomerOperationsService(): CustomerOperationsService {
  return new CustomerOperationsService(
    new PostgresCustomerRepository(getDatabasePool()),
    getCurrentUser,
  );
}
