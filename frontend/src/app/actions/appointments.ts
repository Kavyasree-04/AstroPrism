"use server";

import { revalidatePath } from "next/cache";
import { BackendApiError, backendFetch, readBackendError } from "@/lib/backend-api";

export type AppointmentActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function operationError(response: Response, fallback: string) {
  if (response.status === 401) return "Your session has expired. Sign in again to continue.";
  if (response.status === 403) return "This action is not allowed for your account.";
  return readBackendError(response, fallback);
}

async function unexpectedOperationError(error: unknown) {
  if (error instanceof BackendApiError) return error.message;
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
    const response = await backendFetch("/api/customer/appointments", {
      method: "POST",
      body: JSON.stringify({ slotId }),
    });
    if (!response.ok) return { status: "error", message: await operationError(response, "That time is no longer available. Refresh and choose another slot.") };
    revalidatePath("/dashboard");
    return { status: "success", message: "Appointment request submitted. It is pending astrologer confirmation." };
  } catch (error) {
    return { status: "error", message: await unexpectedOperationError(error) };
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
    const response = await backendFetch(`/api/customer/appointments/${appointmentId}/cancel`, { method: "POST" });
    if (!response.ok) return { status: "error", message: await operationError(response, "This appointment could not be cancelled. Refresh and try again.") };
    revalidatePath("/dashboard");
    revalidatePath("/admin");
    return { status: "success", message: "Appointment cancelled. The introductory entitlement has been restored." };
  } catch (error) {
    return { status: "error", message: await unexpectedOperationError(error) };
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
    const response = await backendFetch("/api/admin/slots", {
      method: "POST",
      body: JSON.stringify({ startsAt: startsAt.toISOString(), durationMinutes: Number(durationValue) }),
    });
    if (!response.ok) return { status: "error", message: await operationError(response, "Could not add this time. It may overlap an existing slot.") };
    revalidatePath("/admin");
    return { status: "success", message: `The ${durationValue}-minute appointment time is now available.` };
  } catch (error) {
    return { status: "error", message: await unexpectedOperationError(error) };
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
    const response = await backendFetch(`/api/admin/appointments/${appointmentId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!response.ok) return { status: "error", message: await operationError(response, "Could not update this appointment. Refresh and try again.") };
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    return { status: "success", message: `Appointment ${status}.` };
  } catch (error) {
    return { status: "error", message: await unexpectedOperationError(error) };
  }
}

export async function removeAvailabilitySlot(
  _previous: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const slotId = formData.get("slotId");
  if (typeof slotId !== "string" || !idPattern.test(slotId)) return { status: "error", message: "Invalid appointment time." };
  try {
    const response = await backendFetch(`/api/admin/slots/${slotId}`, { method: "DELETE" });
    if (!response.ok) return { status: "error", message: await operationError(response, "Could not remove the slot. A booked slot cannot be removed.") };
    revalidatePath("/admin");
    return { status: "success", message: "Available time removed." };
  } catch (error) {
    return { status: "error", message: await unexpectedOperationError(error) };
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
    const response = await backendFetch(`/api/admin/customers/${customerId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!response.ok) return { status: "error", message: await operationError(response, "Could not update this account. Refresh and try again.") };
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    return { status: "success", message: `Customer account ${status}.` };
  } catch (error) {
    return { status: "error", message: await unexpectedOperationError(error) };
  }
}
