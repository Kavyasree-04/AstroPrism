"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backendFetch, readBackendError, sessionCookieName, type BackendUser } from "@/lib/backend-api";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

function readText(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function validEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password: unknown) {
  return typeof password === "string" && password.length >= 12 && Buffer.byteLength(password, "utf8") <= 72;
}

export async function registerAccount(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const fullName = readText(formData, "name");
  const email = readText(formData, "email").toLowerCase();
  const password = formData.get("password");

  if (fullName.length < 2 || fullName.length > 80) {
    return { status: "error", message: "Enter a name between 2 and 80 characters." };
  }
  if (!validEmail(email)) return { status: "error", message: "Enter a valid email address." };
  if (!validPassword(password)) {
    return { status: "error", message: "Password must be at least 12 characters and no more than 72 UTF-8 bytes." };
  }

  try {
    const response = await backendFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ fullName, email, password }),
    });
    if (!response.ok) {
      return { status: "error", message: await readBackendError(response, "We could not create the account. Try again later.") };
    }
    return {
      status: "success",
      message: "If registration can be completed, you can sign in with those details.",
    };
  } catch {
    return { status: "error", message: "Account services are temporarily unavailable. Please try again later." };
  }
}

export async function loginAccount(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = readText(formData, "email").toLowerCase();
  const password = formData.get("password");
  if (!validEmail(email)) return { status: "error", message: "Enter a valid email address." };
  if (!validPassword(password)) return { status: "error", message: "Enter a valid password." };

  try {
    const response = await backendFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) {
      const message = response.status === 429
        ? "Too many sign-in attempts. Please wait before trying again."
        : response.status === 401
          ? "Email or password is incorrect."
          : await readBackendError(response, "Login is temporarily unavailable.");
      return { status: "error", message };
    }

    const body = (await response.json()) as { user: BackendUser; expiresIn: string };
    const setCookie = response.headers.get("set-cookie");
    const cookieParts = setCookie?.split(";") ?? [];
    const cookiePair = cookieParts[0]?.trim();
    const maxAge = Number(cookieParts.find((part) => /^\s*max-age=/i.test(part))?.split("=", 2)[1]);
    const prefix = `${sessionCookieName}=`;
    if (!cookiePair?.startsWith(prefix) || !Number.isFinite(maxAge) || maxAge <= 0 || !body.expiresIn) {
      return { status: "error", message: "Login could not establish a secure session. Please try again." };
    }

    // The backend token is never returned to the browser as JSON. Next.js sets
    // the same HttpOnly token on its own origin so server pages/actions can
    // forward it to Express on subsequent requests.
    const cookieStore = await cookies();
    cookieStore.set(sessionCookieName, decodeURIComponent(cookiePair.slice(prefix.length)), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge,
    });
    redirect(body.user.role === "admin" ? "/admin" : "/dashboard");
  } catch (error) {
    // Next redirect is a framework control-flow exception and must pass through.
    if (typeof error === "object" && error !== null && "digest" in error) throw error;
    return { status: "error", message: "Account services are temporarily unavailable. Please try again later." };
  }
}

export async function logoutAccount() {
  try {
    await backendFetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Local logout must still clear the browser session if Express is offline.
  }
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  redirect("/");
}
