"use server";

import { redirect } from "next/navigation";
import {
  assertSameOriginRequest,
  createAuthService,
  emailSchema,
  fullNameSchema,
  passwordSchema,
  writeSessionCookie,
  removeSessionCookie,
  AuthError,
} from "@/lib/server/auth";
import { AuthRateLimitExceededError, enforceAuthRateLimit } from "@/lib/server/auth/rate-limit.ts";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

export async function registerAccount(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const fullNameResult = fullNameSchema.safeParse(formData.get("name"));
  const emailResult = emailSchema.safeParse(formData.get("email"));
  const password = formData.get("password");

  if (!fullNameResult.success) {
    return { status: "error", message: "Enter a name between 2 and 80 characters." };
  }
  if (!emailResult.success) return { status: "error", message: "Enter a valid email address." };
  const passwordResult = passwordSchema.safeParse(password);
  if (!passwordResult.success) {
    return { status: "error", message: "Password must be at least 12 characters and no more than 72 UTF-8 bytes." };
  }

  try {
    await assertSameOriginRequest();
    await enforceAuthRateLimit("registration");
    await createAuthService().registerCustomer({
      fullName: fullNameResult.data,
      email: emailResult.data,
      password: passwordResult.data,
    });
    return {
      status: "success",
      message: "If registration can be completed, you can sign in with those details.",
    };
  } catch (error) {
    if (error instanceof AuthRateLimitExceededError) {
      return { status: "error", message: "Too many attempts. Please try again later." };
    }
    return { status: "error", message: "Account services are temporarily unavailable. Please try again later." };
  }
}

export async function loginAccount(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const emailResult = emailSchema.safeParse(formData.get("email"));
  const password = formData.get("password");
  if (!emailResult.success) return { status: "error", message: "Enter a valid email address." };
  const passwordResult = passwordSchema.safeParse(password);
  if (!passwordResult.success) return { status: "error", message: "Enter a valid password." };

  try {
    await assertSameOriginRequest();
    await enforceAuthRateLimit("login");
    const authService = createAuthService();
    const result = await authService.login({ email: emailResult.data, password: passwordResult.data });
    await writeSessionCookie(result.accessToken, authService.tokenTtl);
    redirect(result.user.role === "admin" ? "/admin" : "/dashboard");
  } catch (error) {
    // Next redirect is a framework control-flow exception and must pass through.
    if (typeof error === "object" && error !== null && "digest" in error) throw error;
    if (error instanceof AuthError && error.status === 401) {
      return { status: "error", message: "Email or password is incorrect." };
    }
    if (error instanceof AuthRateLimitExceededError) {
      return { status: "error", message: "Too many attempts. Please try again later." };
    }
    return { status: "error", message: "Account services are temporarily unavailable. Please try again later." };
  }
}

export async function logoutAccount() {
  await assertSameOriginRequest();
  await removeSessionCookie();
  redirect("/");
}
