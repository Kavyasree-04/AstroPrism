import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import { AuthService } from "./service.ts";
import { requireRole } from "./authorization.ts";
import {
  AuthError,
  type AuthRepository,
  type AuthUser,
  type NewCustomer,
} from "./types.ts";
import { hashAccountPassword, verifyAccountPassword } from "./password.ts";
import { signAccessToken, tokenAudience, tokenIssuer, verifyAccessToken } from "./token.ts";
import { emailSchema, parseLoginInput, parseRegistrationInput } from "./validation.ts";
import {
  clearSessionCookie,
  readSessionCookie,
  sessionCookieName,
  sessionCookieOptions,
  setSessionCookie,
} from "./cookie-policy.ts";
import { isSameOriginRequest } from "./origin-policy.ts";
import { PostgresAuthRepository } from "./repository.ts";
import type { Pool } from "pg";

const secret = "test-only-jwt-secret-that-is-long-enough";
const password = "astroprism-test-password";
const customerId = "4cc455b4-8600-4fa5-ac4f-3b491629d0d7";

class MemoryAuthRepository implements AuthRepository {
  readonly customers = new Map<string, AuthUser & { passwordHash: string }>();
  readonly credentialLookups: string[] = [];
  readonly idLookups: string[] = [];

  async registerCustomer(customer: NewCustomer): Promise<void> {
    if (this.customers.has(customer.email)) throw Object.assign(new Error("duplicate"), { code: "23505" });
    this.customers.set(customer.email, {
      id: customerId,
      email: customer.email,
      fullName: customer.fullName,
      role: "customer",
      accountStatus: "active",
      passwordHash: customer.passwordHash,
    });
  }

  async findCredentialsByEmail(email: string) {
    this.credentialLookups.push(email);
    return this.customers.get(email) ?? null;
  }

  async findUserById(id: string) {
    this.idLookups.push(id);
    return [...this.customers.values()].find((user) => user.id === id) ?? null;
  }
}

test("email and registration validation normalize inputs and reject role selection", () => {
  assert.deepEqual(emailSchema.parse("  CUSTOMER@Example.COM  "), "customer@example.com");
  assert.equal(parseRegistrationInput({
    fullName: "  Astro Customer  ",
    email: " USER@Example.COM ",
    password,
  }).success, true);
  assert.equal(parseRegistrationInput({ fullName: "A", email: "bad", password }).success, false);
  assert.equal(parseRegistrationInput({ fullName: "Valid Name", email: "a@b.com", password, role: "admin" }).success, false);
  assert.equal(parseLoginInput({ email: "a@b.com", password, userId: customerId }).success, false);
});

test("passwords are bcrypt-hashed and verify without storing plaintext", async () => {
  const hash = await hashAccountPassword(password);
  assert.notEqual(hash, password);
  assert.equal(await verifyAccountPassword(password, hash), true);
  assert.equal(await verifyAccountPassword("incorrect-long-password", hash), false);
});

test("JWT signing preserves subject, issuer, audience, HS256 and expiration checks", () => {
  const token = signAccessToken(customerId, secret, "5m");
  const claims = jwt.decode(token) as jwt.JwtPayload;
  assert.equal(claims.sub, customerId);
  assert.equal(claims.iss, tokenIssuer);
  assert.equal(claims.aud, tokenAudience);
  assert.ok(typeof claims.exp === "number");
  assert.equal(verifyAccessToken(token, secret), customerId);
  assert.throws(() => verifyAccessToken(token, `${secret}-wrong`), /Authentication is required/);

  const expired = jwt.sign({ sub: customerId }, secret, {
    algorithm: "HS256", issuer: tokenIssuer, audience: tokenAudience, expiresIn: -1,
  });
  assert.throws(() => verifyAccessToken(expired, secret), /Authentication is required/);
});

test("session cookie is host-only, HttpOnly, root-scoped, SameSite=Lax and clears with matching attributes", () => {
  const writes: { name: string; value: string; options: ReturnType<typeof sessionCookieOptions> }[] = [];
  let current: { value: string } | undefined;
  const store = {
    get(name: string) { assert.equal(name, sessionCookieName); return current; },
    set(name: string, value: string, options: ReturnType<typeof sessionCookieOptions>) {
      writes.push({ name, value, options });
      current = { value };
    },
  };

  setSessionCookie(store, "opaque-token", 900);
  assert.equal(readSessionCookie(store), "opaque-token");
  assert.deepEqual(writes[0], {
    name: sessionCookieName,
    value: "opaque-token",
    options: { httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: 900 },
  });
  assert.equal("domain" in writes[0]!.options, false);

  clearSessionCookie(store);
  assert.deepEqual(writes[1], {
    name: sessionCookieName,
    value: "",
    options: { httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: 0 },
  });
  assert.equal(readSessionCookie(store), "");
  assert.equal(sessionCookieOptions(900, true).secure, true);
});

test("PostgreSQL auth repository uses registration function and parameterized SELECT-only reads", async () => {
  const calls: { sql: string; values?: unknown[] }[] = [];
  const pool = {
    async query(sql: string, values?: unknown[]) {
      calls.push({ sql, values });
      if (sql.includes("password_hash")) {
        return { rows: [{ id: customerId, email: "person@example.com", full_name: "Astro Customer", role: "customer", account_status: "active", password_hash: "hash" }] };
      }
      if (sql.includes("FROM public.users")) {
        return { rows: [{ id: customerId, email: "person@example.com", full_name: "Astro Customer", role: "customer", account_status: "active" }] };
      }
      return { rows: [] };
    },
  };
  const repository = new PostgresAuthRepository(pool as unknown as Pick<Pool, "query">);
  await repository.registerCustomer({ fullName: "Astro Customer", email: "person@example.com", passwordHash: "hash" });
  const credentials = await repository.findCredentialsByEmail("person@example.com");
  const user = await repository.findUserById(customerId);

  assert.equal(credentials?.passwordHash, "hash");
  assert.equal(user?.role, "customer");
  assert.match(calls[0]!.sql, /public\.register_customer\(\$1, \$2, \$3\)/);
  assert.deepEqual(calls[0]!.values, ["person@example.com", "hash", "Astro Customer"]);
  assert.equal(calls.slice(1).every(({ sql }) => /^\s*SELECT\b/i.test(sql)), true);
  assert.equal(calls[2]!.sql.includes("password_hash"), false);
});

test("registration normalizes, hashes, calls customer repository and keeps duplicate response generic", async () => {
  const repository = new MemoryAuthRepository();
  const service = new AuthService(repository, { jwtSecret: secret, tokenTtl: "15m" });
  const input = { fullName: "  Astro Customer  ", email: " PERSON@EXAMPLE.COM ", password };

  await service.registerCustomer(input);
  await service.registerCustomer(input);
  assert.equal(repository.customers.size, 1);
  const stored = repository.customers.get("person@example.com")!;
  assert.equal(stored.fullName, "Astro Customer");
  assert.equal(stored.role, "customer");
  assert.equal(await verifyAccountPassword(password, stored.passwordHash), true);
});

test("login uses generic failures and returns no password hash", async () => {
  const repository = new MemoryAuthRepository();
  const service = new AuthService(repository, { jwtSecret: secret, tokenTtl: "15m" });
  await service.registerCustomer({ fullName: "Astro Customer", email: "person@example.com", password });

  const result = await service.login({ email: " PERSON@EXAMPLE.COM ", password });
  assert.equal(result.user.id, customerId);
  assert.equal(result.user.role, "customer");
  assert.equal("passwordHash" in result.user, false);
  assert.equal(repository.credentialLookups.at(-1), "person@example.com");

  const failures: AuthError[] = [];
  for (const input of [
    { email: "missing@example.com", password },
    { email: "person@example.com", password: "wrong-password-123" },
  ]) {
    try { await service.login(input); } catch (error) { failures.push(error as AuthError); }
  }
  repository.customers.get("person@example.com")!.accountStatus = "suspended";
  try { await service.login({ email: "person@example.com", password }); } catch (error) { failures.push(error as AuthError); }
  assert.deepEqual(failures.map(({ status, message }) => [status, message]), [
    [401, "Email or password is incorrect."],
    [401, "Email or password is incorrect."],
    [401, "Email or password is incorrect."],
  ]);
});

test("current-user lookup reloads database role and status and rejects suspended users", async () => {
  const repository = new MemoryAuthRepository();
  const service = new AuthService(repository, { jwtSecret: secret, tokenTtl: "15m" });
  await service.registerCustomer({ fullName: "Astro Customer", email: "person@example.com", password });
  const token = signAccessToken(customerId, secret, "15m");

  assert.equal((await service.getCurrentUserFromToken(token)).role, "customer");
  assert.deepEqual(repository.idLookups, [customerId]);

  const user = repository.customers.get("person@example.com")!;
  user.role = "admin";
  assert.equal((await service.getCurrentUserFromToken(token)).role, "admin");
  user.accountStatus = "suspended";
  await assert.rejects(service.getCurrentUserFromToken(token), (error: unknown) => error instanceof AuthError && error.status === 403);
});

test("role checks permit only matching active roles", () => {
  const customer: AuthUser = {
    id: customerId, email: "customer@example.com", fullName: "Customer", role: "customer", accountStatus: "active",
  };
  assert.equal(requireRole(customer, "customer"), customer);
  assert.throws(() => requireRole(customer, "admin"), (error: unknown) => error instanceof AuthError && error.status === 403);
  assert.equal(requireRole({ ...customer, role: "admin" }, "admin").role, "admin");
  assert.throws(() => requireRole({ ...customer, accountStatus: "suspended" }, "customer"), (error: unknown) => error instanceof AuthError && error.status === 403);
});

test("authentication mutations accept only same-origin requests", () => {
  assert.equal(isSameOriginRequest("https://astroprism.example", "astroprism.example"), true);
  assert.equal(isSameOriginRequest("https://attacker.example", "astroprism.example"), false);
  assert.equal(isSameOriginRequest(null, "astroprism.example"), false);
  assert.equal(isSameOriginRequest("javascript:alert(1)", "astroprism.example"), false);
});
