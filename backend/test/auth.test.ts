import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import test from "node:test";
import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.js";
import { authenticate } from "../src/middleware/authenticate.js";
import { authorizeRole } from "../src/middleware/authorize-role.js";
import { errorHandler } from "../src/middleware/error-handler.js";
import type {
  AuthCredential,
  AuthRepository,
  AuthUser,
  NewCustomer,
} from "../src/services/auth-repository.js";
import { AuthService } from "../src/services/auth.service.js";
import type { OperationsRepository } from "../src/services/operations-repository.js";

const testSecret = "test-only-secret-not-used-outside-this-process-0123456789";
const testPassword = "correct-horse-battery-staple";

class InMemoryAuthRepository implements AuthRepository {
  readonly users = new Map<string, AuthCredential>();

  async registerCustomer(customer: NewCustomer): Promise<void> {
    if ([...this.users.values()].some((user) => user.email.toLowerCase() === customer.email)) {
      throw Object.assign(new Error("duplicate"), { code: "23505" });
    }
    const user: AuthCredential = {
      id: randomUUID(),
      email: customer.email,
      fullName: customer.fullName,
      role: "customer",
      accountStatus: "active",
      passwordHash: customer.passwordHash,
    };
    this.users.set(user.id, user);
  }

  async findCredentialsByEmail(email: string): Promise<AuthCredential | null> {
    return [...this.users.values()].find((user) => user.email === email) ?? null;
  }

  async findUserById(id: string): Promise<AuthUser | null> {
    const user = this.users.get(id);
    return user ? this.publicUser(user) : null;
  }

  private publicUser(user: AuthCredential): AuthUser {
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return { ...publicUser };
  }
}

function setup(operationsRepository = fakeOperationsRepository(), secureCookies = false) {
  const repository = new InMemoryAuthRepository();
  const service = new AuthService(repository, { jwtSecret: testSecret, tokenTtl: "15m" });
  const app = createApp({
    frontendOrigin: "http://localhost:3000",
    authService: service,
    authRepository: repository,
    checkDatabaseHealth: async () => true,
    operationsRepository,
    secureCookies,
  });
  return { repository, service, app, operationsRepository };
}

class RecordingOperationsRepository implements OperationsRepository {
  calls: unknown[][] = [];
  async getCustomerDashboard(id: string) { this.calls.push(["customerDashboard", id]); return { userId: id, appointments: [], availableSlots: [] }; }
  async listCustomerAppointments(id: string) { this.calls.push(["customerAppointments", id]); return []; }
  async listAvailableSlots() { this.calls.push(["availableSlots"]); return [{ id: "slot" }]; }
  async getAdminDashboard() { this.calls.push(["adminDashboard"]); return { customers: [], appointments: [], slots: [] }; }
  async listAdminAppointments() { this.calls.push(["adminAppointments"]); return []; }
  async listAdminSlots() { this.calls.push(["adminSlots"]); return []; }
  async listCustomers() { this.calls.push(["customers"]); return []; }
  async bookAppointment(customerId: string, slotId: string) { this.calls.push(["book", customerId, slotId]); return "appointment-id"; }
  async cancelAppointment(customerId: string, appointmentId: string) {
    this.calls.push(["cancel", customerId, appointmentId]);
    if (appointmentId === "00000000-0000-4000-8000-000000000099") throw Object.assign(new Error("owner mismatch"), { code: "42501" });
    if (appointmentId === "00000000-0000-4000-8000-000000000098") throw Object.assign(new Error("invalid transition"), { code: "23514" });
    return appointmentId;
  }
  async createSlot(adminId: string, startsAt: string, duration: 30 | 60) { this.calls.push(["createSlot", adminId, startsAt, duration]); return "slot-id"; }
  async deleteSlot(adminId: string, slotId: string) { this.calls.push(["deleteSlot", adminId, slotId]); }
  async updateAppointmentStatus(adminId: string, appointmentId: string, status: "confirmed" | "completed" | "cancelled") { this.calls.push(["appointmentStatus", adminId, appointmentId, status]); }
  async updateCustomerStatus(adminId: string, customerId: string, status: "active" | "suspended") { this.calls.push(["customerStatus", adminId, customerId, status]); }
}

function fakeOperationsRepository(): OperationsRepository {
  return new RecordingOperationsRepository();
}


async function withServer<T>(app: express.Express, action: (origin: string) => Promise<T>): Promise<T> {
  const server: Server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address() as AddressInfo;
  try {
    return await action(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("registration validates and normalizes customer input, hashes passwords, and hides duplicate email status", async () => {
  const { repository, app } = setup();
  await withServer(app, async (origin) => {
    const registration = {
      fullName: "  Astro Customer  ",
      email: "  CUSTOMER@Example.COM ",
      password: testPassword,
    };
    const first = await fetch(`${origin}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify(registration),
    });
    const firstBody = await first.json();
    assert.equal(first.status, 202);
    assert.deepEqual(firstBody, {
      message: "If registration can be completed, you can sign in with those details.",
    });
    assert.equal(repository.users.size, 1);

    const stored = [...repository.users.values()][0];
    assert.equal(stored.email, "customer@example.com");
    assert.equal(stored.fullName, "Astro Customer");
    assert.equal(stored.role, "customer");
    assert.notEqual(stored.passwordHash, testPassword);
    assert.equal(await bcrypt.compare(testPassword, stored.passwordHash), true);
    assert.equal(JSON.stringify(firstBody).includes(stored.passwordHash), false);

    const duplicate = await fetch(`${origin}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify(registration),
    });
    assert.equal(duplicate.status, first.status);
    assert.deepEqual(await duplicate.json(), firstBody);

    const adminAttempt = await fetch(`${origin}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ ...registration, email: "admin@example.com", role: "admin" }),
    });
    assert.equal(adminAttempt.status, 400);
    assert.equal(repository.users.size, 1);

    const invalid = await fetch(`${origin}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ fullName: "A", email: "bad-email", password: "short" }),
    });
    assert.equal(invalid.status, 400);
  });
});

test("login uses generic failures, signs an expiring user-ID token, and returns no hash", async () => {
  const { repository, service, app } = setup();
  await service.registerCustomer({ fullName: "Test User", email: "test@example.com", password: testPassword });
  const stored = [...repository.users.values()][0];

  await withServer(app, async (origin) => {
    const login = async (email: string, password: string) => fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email, password }),
    });

    const success = await login("TEST@EXAMPLE.COM", testPassword);
    assert.equal(success.status, 200);
    assert.equal(success.headers.get("cache-control"), "no-store");
    const body = await success.json();
    assert.equal(body.user.id, stored.id);
    assert.equal(body.user.role, "customer");
    assert.equal(body.expiresIn, "15m");
    assert.equal("passwordHash" in body.user, false);
    assert.equal("password_hash" in body.user, false);
    const cookie = success.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie?.startsWith("astroprism_session="));
    assert.equal(success.headers.get("access-control-allow-credentials"), "true");
    assert.equal("accessToken" in body, false);
    const verifiedId = service.verifyAccessToken(decodeURIComponent(cookie!.slice("astroprism_session=".length)));
    assert.equal(verifiedId, stored.id);
    assert.equal(jwt.decode(decodeURIComponent(cookie!.slice("astroprism_session=".length)))?.sub, stored.id);

    const wrongPassword = await login("test@example.com", "wrong-password-long");
    const unknownEmail = await login("missing@example.com", "wrong-password-long");
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.deepEqual(await wrongPassword.json(), await unknownEmail.json());

    const expired = jwt.sign({ sub: stored.id }, testSecret, {
      algorithm: "HS256",
      issuer: "astroprism-api",
      audience: "astroprism-client",
      expiresIn: -1,
    });
    assert.throws(() => service.verifyAccessToken(expired), /Authentication is required/);
    assert.throws(() => service.verifyAccessToken(`${cookie}tampered`), /Authentication is required/);
  });
});

test("/me and role middleware use current database role/status and ignore supplied user IDs", async () => {
  const { repository, service, app } = setup();
  await service.registerCustomer({ fullName: "Current User", email: "current@example.com", password: testPassword });
  const stored = [...repository.users.values()][0];
  const token = (await service.login(stored.email, testPassword)).accessToken;

  const protectedApp = express();
  protectedApp.get(
    "/admin-check",
    authenticate(service, repository),
    authorizeRole("admin"),
    (request, response) => response.json({ id: request.authUser?.id }),
  );
  protectedApp.use(errorHandler);
  await withServer(app, async (origin) => {
    const headers = { cookie: `astroprism_session=${encodeURIComponent(token)}` };
    const me = await fetch(`${origin}/api/auth/me?userId=${randomUUID()}`, { headers });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).user.id, stored.id);
  });

  await withServer(protectedApp, async (origin) => {
    const headers = { cookie: `astroprism_session=${encodeURIComponent(token)}` };
    const beforePromotion = await fetch(`${origin}/admin-check`, { headers });
    assert.equal(beforePromotion.status, 403);

    repository.users.get(stored.id)!.role = "admin";
    const afterPromotion = await fetch(`${origin}/admin-check`, { headers });
    assert.equal(afterPromotion.status, 200);
    assert.deepEqual(await afterPromotion.json(), { id: stored.id });

    repository.users.get(stored.id)!.accountStatus = "suspended";
    const suspendedAdmin = await fetch(`${origin}/admin-check`, { headers });
    assert.equal(suspendedAdmin.status, 403);
  });

  repository.users.get(stored.id)!.accountStatus = "suspended";
  await withServer(app, async (origin) => {
    const headers = { cookie: `astroprism_session=${encodeURIComponent(token)}` };
    const suspendedMe = await fetch(`${origin}/api/auth/me`, { headers });
    assert.equal(suspendedMe.status, 403);
    const suspendedLogin = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email: stored.email, password: testPassword }),
    });
    assert.equal(suspendedLogin.status, 401);
  });
});

test("logout is stateless and signup/login rate limits return safe 429 responses", async () => {
  const { service, repository, app } = setup();
  await service.registerCustomer({ fullName: "Logout User", email: "logout@example.com", password: testPassword });
  const registered = [...repository.users.values()][0];
  const accessToken = (await service.login(registered.email, testPassword)).accessToken;
  await withServer(app, async (origin) => {
    const cookie = `astroprism_session=${encodeURIComponent(accessToken)}`;
    const logout = await fetch(`${origin}/api/auth/logout`, { method: "POST", headers: { origin: "http://localhost:3000", cookie } });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie") ?? "", /Expires=Thu, 01 Jan 1970/i);
    const stillValid = await fetch(`${origin}/api/auth/me`, {
      headers: { cookie },
    });
    assert.equal(stillValid.status, 200);
  });

  const rateLimited = setup().app;
  await withServer(rateLimited, async (origin) => {
    const sendInvalidSignup = () => fetch(`${origin}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ fullName: "X", email: "invalid", password: "bad" }),
    });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.equal((await sendInvalidSignup()).status, 400);
    }
    const limited = await sendInvalidSignup();
    assert.equal(limited.status, 429);
    assert.match((await limited.json()).error.message, /Too many registration attempts/);
  });

  const loginLimited = setup().app;
  await withServer(loginLimited, async (origin) => {
    const attemptLogin = () => fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email: "missing@example.com", password: testPassword }),
    });
    for (let attempt = 0; attempt < 10; attempt += 1) {
      assert.equal((await attemptLogin()).status, 401);
    }
    const limited = await attemptLogin();
    assert.equal(limited.status, 429);
    assert.match((await limited.json()).error.message, /Too many sign-in attempts/);
  });

});

test("production login cookies are Secure, HttpOnly, SameSite=Lax, and API-scoped", async () => {
  const { repository, service, app } = setup(undefined, true);
  await service.registerCustomer({ fullName: "Secure Cookie", email: "cookie@example.com", password: testPassword });
  await withServer(app, async (origin) => {
    const response = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email: "cookie@example.com", password: testPassword }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie") ?? "";
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /Secure/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\/api/i);
    assert.equal((await response.json()).user.email, [...repository.users.values()][0].email);
  });
});

test("customer dashboard, listings, and booking APIs use the verified customer ID", async () => {
  const operations = new RecordingOperationsRepository();
  const { repository, service, app } = setup(operations);
  await service.registerCustomer({ fullName: "Booking User", email: "booking@example.com", password: testPassword });
  const user = [...repository.users.values()][0];
  const token = (await service.login(user.email, testPassword)).accessToken;
  const headers = {
    cookie: `astroprism_session=${encodeURIComponent(token)}`,
    origin: "http://localhost:3000",
    "content-type": "application/json",
  };

  await withServer(app, async (origin) => {
    const dashboard = await fetch(`${origin}/api/customer/dashboard?userId=${randomUUID()}`, { headers });
    assert.equal(dashboard.status, 200);
    assert.equal((await dashboard.json()).userId, user.id);

    const slots = await fetch(`${origin}/api/customer/slots`, { headers });
    assert.equal(slots.status, 200);
    assert.deepEqual((await slots.json()).slots, [{ id: "slot" }]);
    assert.equal((await fetch(`${origin}/api/customer/appointments`, { headers })).status, 200);

    const invalid = await fetch(`${origin}/api/customer/appointments`, {
      method: "POST", headers,
      body: JSON.stringify({ slotId: randomUUID(), customerId: randomUUID() }),
    });
    assert.equal(invalid.status, 400);

    const slotId = randomUUID();
    const booking = await fetch(`${origin}/api/customer/appointments`, {
      method: "POST", headers,
      body: JSON.stringify({ slotId }),
    });
    assert.equal(booking.status, 201);
    assert.deepEqual(await booking.json(), { appointmentId: "appointment-id", status: "pending" });
    assert.deepEqual(operations.calls.find((call) => call[0] === "book"), ["book", user.id, slotId]);

    const missingOrigin = await fetch(`${origin}/api/customer/appointments`, {
      method: "POST", headers: { ...headers, origin: "https://attacker.example" },
      body: JSON.stringify({ slotId: randomUUID() }),
    });
    assert.equal(missingOrigin.status, 403);
  });
});

test("customer cancellation succeeds only for the authenticated owner and rejects repeats", async () => {
  const operations = new RecordingOperationsRepository();
  const { repository, service, app } = setup(operations);
  await service.registerCustomer({ fullName: "Cancel User", email: "cancel@example.com", password: testPassword });
  const user = [...repository.users.values()][0];
  const token = (await service.login(user.email, testPassword)).accessToken;
  const headers = {
    cookie: `astroprism_session=${encodeURIComponent(token)}`,
    origin: "http://localhost:3000",
  };

  await withServer(app, async (origin) => {
    const ownId = randomUUID();
    const success = await fetch(`${origin}/api/customer/appointments/${ownId}/cancel`, {
      method: "POST", headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ customerId: randomUUID() }),
    });
    assert.equal(success.status, 200);
    assert.deepEqual(await success.json(), { appointmentId: ownId, status: "cancelled" });
    assert.deepEqual(operations.calls.at(-1), ["cancel", user.id, ownId]);

    const foreign = await fetch(`${origin}/api/customer/appointments/00000000-0000-4000-8000-000000000099/cancel`, { method: "POST", headers });
    assert.equal(foreign.status, 403);

    const repeated = await fetch(`${origin}/api/customer/appointments/00000000-0000-4000-8000-000000000098/cancel`, { method: "POST", headers });
    assert.equal(repeated.status, 409);

    const unauthenticated = await fetch(`${origin}/api/customer/appointments/${ownId}/cancel`, {
      method: "POST", headers: { origin: "http://localhost:3000" },
    });
    assert.equal(unauthenticated.status, 401);
  });
});

test("admin dashboard and mutations require current admin role and use function calls", async () => {
  const operations = new RecordingOperationsRepository();
  const { repository, service, app } = setup(operations);
  await service.registerCustomer({ fullName: "Admin Test", email: "admin-test@example.com", password: testPassword });
  const user = [...repository.users.values()][0];
  const token = (await service.login(user.email, testPassword)).accessToken;
  const headers = {
    cookie: `astroprism_session=${encodeURIComponent(token)}`,
    origin: "http://localhost:3000",
    "content-type": "application/json",
  };
  await withServer(app, async (origin) => {
    assert.equal((await fetch(`${origin}/api/admin/dashboard`, { headers })).status, 403);
    repository.users.get(user.id)!.role = "admin";

    const dashboard = await fetch(`${origin}/api/admin/dashboard`, { headers });
    assert.equal(dashboard.status, 200);
    assert.deepEqual(await dashboard.json(), { customers: [], appointments: [], slots: [] });
    assert.equal((await fetch(`${origin}/api/admin/appointments`, { headers })).status, 200);
    assert.equal((await fetch(`${origin}/api/admin/slots`, { headers })).status, 200);
    assert.equal((await fetch(`${origin}/api/admin/customers`, { headers })).status, 200);

    const appointmentId = randomUUID();
    for (const statusValue of ["confirmed", "completed", "cancelled"] as const) {
      const appointmentStatus = await fetch(`${origin}/api/admin/appointments/${appointmentId}/status`, {
        method: "PATCH", headers, body: JSON.stringify({ status: statusValue }),
      });
      assert.equal(appointmentStatus.status, 200);
    }
    assert.deepEqual(operations.calls.filter((call) => call[0] === "appointmentStatus"), [
      ["appointmentStatus", user.id, appointmentId, "confirmed"],
      ["appointmentStatus", user.id, appointmentId, "completed"],
      ["appointmentStatus", user.id, appointmentId, "cancelled"],
    ]);

    const customerId = randomUUID();
    const status = await fetch(`${origin}/api/admin/customers/${customerId}/status`, {
      method: "PATCH", headers, body: JSON.stringify({ status: "suspended" }),
    });
    assert.equal(status.status, 200);
    assert.deepEqual(operations.calls.find((call) => call[0] === "customerStatus"), ["customerStatus", user.id, customerId, "suspended"]);

    const start = new Date(Date.now() + 3_600_000).toISOString();
    const created = await fetch(`${origin}/api/admin/slots`, {
      method: "POST", headers, body: JSON.stringify({ startsAt: start, durationMinutes: 60 }),
    });
    assert.equal(created.status, 201);
    assert.deepEqual(operations.calls.find((call) => call[0] === "createSlot"), ["createSlot", user.id, start, 60]);

    const slotId = randomUUID();
    const deleted = await fetch(`${origin}/api/admin/slots/${slotId}`, { method: "DELETE", headers });
    assert.equal(deleted.status, 204);
    assert.deepEqual(operations.calls.find((call) => call[0] === "deleteSlot"), ["deleteSlot", user.id, slotId]);

    repository.users.get(user.id)!.accountStatus = "suspended";
    assert.equal((await fetch(`${origin}/api/admin/dashboard`, { headers })).status, 403);
  });
});
