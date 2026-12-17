import { Router } from "express";
import { z } from "zod";
import type { AppDependencies } from "../app.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorizeRole } from "../middleware/authorize-role.js";
import { validateBody } from "../middleware/validate-request.js";
import { requireFrontendOrigin } from "./auth.routes.js";
import { toSafeDatabaseError } from "../utils/database-error.js";

const uuidSchema = z.uuid();
const slotSchema = z.object({
  startsAt: z.iso.datetime({ offset: true }).refine((value) => Date.parse(value) > Date.now(), "Slot must be in the future"),
  durationMinutes: z.union([z.literal(30), z.literal(60)]),
}).strict();
const appointmentStatusSchema = z.object({
  status: z.enum(["confirmed", "completed", "cancelled"]),
}).strict();
const customerStatusSchema = z.object({ status: z.enum(["active", "suspended"]) }).strict();

export function createAdminRouter(dependencies: AppDependencies): Router {
  const router = Router();
  router.use((_request, response, next) => { response.setHeader("Cache-Control", "no-store"); next(); });
  router.use(authenticate(dependencies.authService, dependencies.authRepository), authorizeRole("admin"));

  router.get("/dashboard", async (_request, response, next) => {
    try { response.json(await dependencies.operationsRepository.getAdminDashboard()); }
    catch (error) { next(toSafeDatabaseError(error)); }
  });
  router.get("/appointments", async (_request, response, next) => {
    try { response.json({ appointments: await dependencies.operationsRepository.listAdminAppointments() }); }
    catch (error) { next(toSafeDatabaseError(error)); }
  });
  router.get("/slots", async (_request, response, next) => {
    try { response.json({ slots: await dependencies.operationsRepository.listAdminSlots() }); }
    catch (error) { next(toSafeDatabaseError(error)); }
  });
  router.get("/customers", async (_request, response, next) => {
    try { response.json({ customers: await dependencies.operationsRepository.listCustomers() }); }
    catch (error) { next(toSafeDatabaseError(error)); }
  });

  router.post("/slots", requireFrontendOrigin(dependencies.frontendOrigin), validateBody(slotSchema), async (request, response, next) => {
    try {
      const id = await dependencies.operationsRepository.createSlot(
        request.authUser!.id, request.body.startsAt, request.body.durationMinutes,
      );
      response.status(201).json({ id });
    } catch (error) { next(toSafeDatabaseError(error)); }
  });
  router.delete("/slots/:slotId", requireFrontendOrigin(dependencies.frontendOrigin), async (request, response, next) => {
    const parsed = uuidSchema.safeParse(request.params.slotId);
    if (!parsed.success) { next(parsed.error); return; }
    try {
      await dependencies.operationsRepository.deleteSlot(request.authUser!.id, parsed.data);
      response.status(204).end();
    } catch (error) { next(toSafeDatabaseError(error)); }
  });
  router.patch("/appointments/:appointmentId/status", requireFrontendOrigin(dependencies.frontendOrigin), validateBody(appointmentStatusSchema), async (request, response, next) => {
    const parsed = uuidSchema.safeParse(request.params.appointmentId);
    if (!parsed.success) { next(parsed.error); return; }
    try {
      await dependencies.operationsRepository.updateAppointmentStatus(request.authUser!.id, parsed.data, request.body.status);
      response.json({ status: request.body.status });
    } catch (error) { next(toSafeDatabaseError(error)); }
  });
  router.patch("/customers/:customerId/status", requireFrontendOrigin(dependencies.frontendOrigin), validateBody(customerStatusSchema), async (request, response, next) => {
    const parsed = uuidSchema.safeParse(request.params.customerId);
    if (!parsed.success) { next(parsed.error); return; }
    try {
      await dependencies.operationsRepository.updateCustomerStatus(request.authUser!.id, parsed.data, request.body.status);
      response.json({ status: request.body.status });
    } catch (error) { next(toSafeDatabaseError(error)); }
  });

  return router;
}
