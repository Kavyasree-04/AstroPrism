import "server-only";
import { getDatabasePool } from "../db.ts";
import { getCurrentUser } from "../auth/index.ts";
import { PostgresAdminRepository } from "./repository.ts";
import { AdminOperationsService } from "./service.ts";

export { AdminOperationError, AdminOperationsService } from "./service.ts";
export { PostgresAdminRepository } from "./repository.ts";
export type { AdminAppointmentRecord, AdminAppointmentStatus, AdminCustomerStatus, AdminDashboardData, AdminSlotRecord } from "./repository.ts";

export function createAdminOperationsService(): AdminOperationsService {
  return new AdminOperationsService(
    new PostgresAdminRepository(getDatabasePool()),
    getCurrentUser,
  );
}
