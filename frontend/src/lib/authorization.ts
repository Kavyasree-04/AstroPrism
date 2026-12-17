import "server-only";

import { redirect } from "next/navigation";
import { BackendApiError, getCurrentUser, type BackendUser } from "./backend-api";

export type CustomerProfile = BackendUser;

export async function requireCustomerProfile() {
  let user: BackendUser;
  try {
    user = await getCurrentUser();
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 401) redirect("/login?next=/dashboard");
    if (error instanceof BackendApiError && error.status === 403) return { suspended: true as const };
    return { profileError: true as const };
  }

  if (user.role !== "customer") redirect("/admin");
  if (user.accountStatus !== "active") return { suspended: true as const };
  return { profile: user };
}

export async function requireAdminProfile() {
  let user: BackendUser;
  try {
    user = await getCurrentUser();
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 401) redirect("/login?next=/admin");
    if (error instanceof BackendApiError && error.status === 403) return { profileError: true as const };
    return { profileError: true as const };
  }

  if (user.role !== "admin") redirect("/dashboard");
  if (user.accountStatus !== "active") return { profileError: true as const };
  return { profile: user };
}

export async function getOptionalCurrentUser(): Promise<BackendUser | null> {
  try {
    return await getCurrentUser();
  } catch {
    return null;
  }
}
