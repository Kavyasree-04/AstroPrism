import { Router } from "express";
import { z } from "zod";
import type { AppDependencies } from "../app.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorizeRole } from "../middleware/authorize-role.js";
import { validateBody } from "../middleware/validate-request.js";
import { requireFrontendOrigin } from "./auth.routes.js";
import { toSafeDatabaseError } from "../utils/database-error.js";

const uuidSchema = z.uuid();
const bookingSchema = z.object({ slotId: uuidSchema }).strict();

export function createCustomerRouter(dependencies: AppDependencies): Router {
  const router = Router();
  router.use((_request, response, next) => { response.setHeader("Cache-Control", "no-store"); next(); });
  const customerOnly = [authenticate(dependencies.authService, dependencies.authRepository), authorizeRole("customer")];

  router.get("/dashboard", ...customerOnly, async (request, response, next) => {
    try {
      response.json(await dependencies.operationsRepository.getCustomerDashboard(request.authUser!.id));
    } catch (error) { next(toSafeDatabaseError(error)); }
  });

  router.get("/appointments", ...customerOnly, async (request, response, next) => {
    try { response.json({ appointments: await dependencies.operationsRepository.listCustomerAppointments(request.authUser!.id) }); }
    catch (error) { next(toSafeDatabaseError(error)); }
  });

  router.get("/slots", ...customerOnly, async (_request, response, next) => {
    try { response.json({ slots: await dependencies.operationsRepository.listAvailableSlots() }); }
    catch (error) { next(toSafeDatabaseError(error)); }
  });

  router.post("/appointments", requireFrontendOrigin(dependencies.frontendOrigin), ...customerOnly, validateBody(bookingSchema), async (request, response, next) => {
    try {
      const appointmentId = await dependencies.operationsRepository.bookAppointment(request.authUser!.id, request.body.slotId);
      response.status(201).json({ appointmentId, status: "pending" });
    } catch (error) { next(toSafeDatabaseError(error)); }
  });

  router.post("/appointments/:appointmentId/cancel", requireFrontendOrigin(dependencies.frontendOrigin), ...customerOnly, async (request, response, next) => {
    const parsed = uuidSchema.safeParse(request.params.appointmentId);
    if (!parsed.success) { next(parsed.error); return; }
    try {
      const appointmentId = await dependencies.operationsRepository.cancelAppointment(
        request.authUser!.id,
        parsed.data,
      );
      response.status(200).json({ appointmentId, status: "cancelled" });
    } catch (error) { next(toSafeDatabaseError(error)); }
  });

  return router;
}
