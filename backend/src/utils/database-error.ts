import { AppError } from "./app-error.js";

export function toSafeDatabaseError(error: unknown): Error {
  const code = typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
  switch (code) {
    case "42501": return new AppError(403, "You are not allowed to perform this operation");
    case "P0002": return new AppError(404, "The requested record was not found");
    case "22023": return new AppError(400, "The supplied operation details are invalid");
    case "23P01": return new AppError(409, "That appointment time overlaps another slot");
    case "23505": return new AppError(409, "That operation conflicts with an existing record");
    case "23514": return new AppError(409, "That status change is not allowed");
    case "P0001": return new AppError(409, "The appointment, slot, or entitlement is no longer available");
    default: return error instanceof Error ? error : new Error("Database operation failed");
  }
}
