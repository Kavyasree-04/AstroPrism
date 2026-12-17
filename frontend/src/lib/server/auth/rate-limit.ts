import "server-only";
import { createHmac, randomUUID } from "node:crypto";

export type AuthRateLimitScope = "login" | "registration";
export interface AuthRateLimitDecision { allowed: boolean; remaining: number }
export interface AuthRateLimitStore {
  consume(input: { key: string; now: number; windowMs: number; limit: number; member: string }): Promise<number>;
}

const policies: Record<AuthRateLimitScope, { limit: number; windowMs: number }> = {
  login: { limit: 10, windowMs: 15 * 60 * 1000 },
  registration: { limit: 5, windowMs: 60 * 60 * 1000 },
};

const consumeScript = [
  "local now = tonumber(ARGV[1])",
  "local window = tonumber(ARGV[2])",
  "redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)",
  "redis.call('ZADD', KEYS[1], now, ARGV[3])",
  "redis.call('PEXPIRE', KEYS[1], window)",
  "return redis.call('ZCARD', KEYS[1])",
].join("\n");

export class AuthRateLimitExceededError extends Error {
  constructor() {
    super("Too many authentication attempts. Please try again later.");
    this.name = "AuthRateLimitExceededError";
  }
}

export class SharedRateLimitUnavailableError extends Error {
  constructor() {
    super("The shared authentication rate limiter is unavailable.");
    this.name = "SharedRateLimitUnavailableError";
  }
}

export class UpstashRestRateLimitStore implements AuthRateLimitStore {
  private readonly url: string;
  private readonly token: string;

  constructor(url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN) {
    if (!url || !token) throw new SharedRateLimitUnavailableError();
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error();
      this.url = parsed.toString().replace(/\/$/, "");
    } catch {
      throw new SharedRateLimitUnavailableError();
    }
    this.token = token;
  }

  async consume(input: { key: string; now: number; windowMs: number; limit: number; member: string }): Promise<number> {
    let response: Response;
    try {
      response = await fetch(this.url, {
        method: "POST",
        headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
        body: JSON.stringify(["EVAL", consumeScript, "1", input.key, input.now, input.windowMs, input.member]),
        signal: AbortSignal.timeout(2_000),
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const payload: unknown = await response.json();
      if (typeof payload !== "object" || payload === null || !("result" in payload) || typeof payload.result !== "number") throw new Error();
      return payload.result;
    } catch {
      throw new SharedRateLimitUnavailableError();
    }
  }
}

export async function checkAuthRateLimit(
  scope: AuthRateLimitScope,
  clientAddress: string | null,
  store: AuthRateLimitStore = new UpstashRestRateLimitStore(),
  now = Date.now(),
  keySecret = process.env.AUTH_JWT_SECRET,
): Promise<AuthRateLimitDecision> {
  if (!keySecret || Buffer.byteLength(keySecret, "utf8") < 32) throw new SharedRateLimitUnavailableError();
  const policy = policies[scope];
  const safeAddress = clientAddress?.trim() || "unknown-client";
  const addressDigest = createHmac("sha256", keySecret).update(safeAddress).digest("hex");
  const key = `astroprism:auth:${scope}:${addressDigest}`;
  try {
    const count = await store.consume({ key, now, windowMs: policy.windowMs, limit: policy.limit, member: randomUUID() });
    const allowed = count <= policy.limit;
    if (!allowed) throw new AuthRateLimitExceededError();
    return { allowed, remaining: policy.limit - count };
  } catch (error) {
    if (error instanceof AuthRateLimitExceededError || error instanceof SharedRateLimitUnavailableError) throw error;
    throw new SharedRateLimitUnavailableError();
  }
}

/** Vercel overwrites x-forwarded-for at its edge, making it suitable here. */
export async function enforceAuthRateLimit(scope: AuthRateLimitScope): Promise<AuthRateLimitDecision> {
  const { headers } = await import("next/headers");
  const requestHeaders = await headers();
  const clientAddress = requestHeaders.get("x-forwarded-for")?.split(",", 1)[0]?.trim() ?? null;
  return checkAuthRateLimit(scope, clientAddress);
}
