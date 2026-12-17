"use server";

import { revalidatePath } from "next/cache";
import { AuthError, assertSameOriginRequest } from "@/lib/server/auth";
import { createCustomerOperationsService, CustomerOperationError } from "@/lib/server/customer";
import { AdminOperationError, createAdminOperationsService } from "@/lib/server/admin";

export type AppointmentActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function customerOperationError(error: unknown, fallback: string) {
  if (error instanceof AuthError && error.status === 401) return "Your session has expired. Sign in again to continue.";
  if (error instanceof AuthError && error.status === 403) return "This action is not allowed for your account.";
  if (error instanceof CustomerOperationError) {
    return error.status === 500 ? fallback : error.message;
  }
  return "AstroPrism account services are temporarily unavailable. Please try again.";
}

function adminOperationError(error: unknown, fallback: string) {
  if (error instanceof AuthError && error.status === 401) return "Your session has expired. Sign in again to continue.";
  if (error instanceof AuthError && error.status === 403) return "This action is not allowed for your account.";
  if (error instanceof AdminOperationError) return error.status === 500 ? fallback : error.message;
  return "AstroPrism account services are temporarily unavailable. Please try again.";
}

export async function requestAppointment(
  _previous: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const slotId = formData.get("slotId");
  if (typeof slotId !== "string" || !idPattern.test(slotId)) {
    return { status: "error", message: "Choose a valid available appointment time." };
  }
  try {
    await assertSameOriginRequest();
    await createCustomerOperationsService().bookAppointment(slotId);
    revalidatePath("/dashboard");
    return { status: "success", message: "Appointment request submitted. It is pending astrologer confirmation." };
  } catch (error) {
    return { status: "error", message: customerOperationError(error, "That time is no longer available. Refresh and choose another slot.") };
  }
}

export async function cancelCustomerAppointment(
  _previous: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const appointmentId = formData.get("appointmentId");
  if (typeof appointmentId !== "string" || !idPattern.test(appointmentId)) {
    return { status: "error", message: "Choose a valid appointment to cancel." };
  }
  try {
    await assertSameOriginRequest();
    await createCustomerOperationsService().cancelAppointment(appointmentId);
    revalidatePath("/dashboard");
    revalidatePath("/admin");
    return { status: "success", message: "Appointment cancelled. The introductory entitlement has been restored." };
  } catch (error) {
    return { status: "error", message: customerOperationError(error, "This appointment could not be cancelled. Refresh and try again.") };
  }
}

export async function createAvailabilitySlot(
  _previous: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const startsAtValue = formData.get("startsAtUtc");
  const durationValue = formData.get("durationMinutes");
  if (durationValue !== "30" && durationValue !== "60") return { status: "error", message: "Choose a valid appointment duration." };
  if (typeof startsAtValue !== "string") return { status: "error", message: "Choose an appointment date and time." };
  const startsAt = new Date(startsAtValue);
  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
    return { status: "error", message: "Appointment availability must be a valid future time." };
  }
  try {
    await assertSameOriginRequest();
    await createAdminOperationsService().createSlot(startsAt.toISOString(), Number(durationValue));
    revalidatePath("/admin");
    return { status: "success", message: `The ${durationValue}-minute appointment time is now available.` };
  } catch (error) {
    return { status: "error", message: adminOperationError(error, "Could not add this time. It may overlap an existing slot.") };
  }
}

export async function updateAppointmentStatus(
  _previous: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const appointmentId = formData.get("appointmentId");
  const status = formData.get("status");
  if (typeof appointmentId !== "string" || !idPattern.test(appointmentId)) return { status: "error", message: "Invalid appointment." };
  if (status !== "confirmed" && status !== "completed" && status !== "cancelled") return { status: "error", message: "Unsupported appointment status." };
  try {
    await assertSameOriginRequest();
    await createAdminOperationsService().updateAppointmentStatus(appointmentId, status);
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    return { status: "success", message: `Appointment ${status}.` };
  } catch (error) {
    return { status: "error", message: adminOperationError(error, "Could not update this appointment. Refresh and try again.") };
  }
}

export async function removeAvailabilitySlot(
  _previous: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const slotId = formData.get("slotId");
  if (typeof slotId !== "string" || !idPattern.test(slotId)) return { status: "error", message: "Invalid appointment time." };
  try {
    await assertSameOriginRequest();
    await createAdminOperationsService().deleteSlot(slotId);
    revalidatePath("/admin");
    return { status: "success", message: "Available time removed." };
  } catch (error) {
    return { status: "error", message: adminOperationError(error, "Could not remove the slot. A booked slot cannot be removed.") };
  }
}

export async function updateCustomerStatus(
  _previous: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const customerId = formData.get("customerId");
  const status = formData.get("status");
  if (typeof customerId !== "string" || !idPattern.test(customerId)) return { status: "error", message: "Invalid customer account." };
  if (status !== "active" && status !== "suspended") return { status: "error", message: "Unsupported account status." };
  try {
    await assertSameOriginRequest();
    await createAdminOperationsService().updateCustomerStatus(customerId, status);
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    return { status: "success", message: `Customer account ${status}.` };
  } catch (error) {
    return { status: "error", message: adminOperationError(error, "Could not update this account. Refresh and try again.") };
  }
}
