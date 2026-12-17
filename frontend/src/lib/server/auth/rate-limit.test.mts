import assert from "node:assert/strict";
import test from "node:test";
import {
  AuthRateLimitExceededError,
  SharedRateLimitUnavailableError,
  UpstashRestRateLimitStore,
  checkAuthRateLimit,
  type AuthRateLimitStore,
} from "./rate-limit.ts";

class MemoryRateLimitStore implements AuthRateLimitStore {
  readonly inputs: Parameters<AuthRateLimitStore["consume"]>[0][] = [];
  private count = 0;

  async consume(input: Parameters<AuthRateLimitStore["consume"]>[0]): Promise<number> {
    this.inputs.push(input);
    return ++this.count;
  }
}

test("auth rate limits use a shared-store sliding window and hash the client address", async () => {
  const store = new MemoryRateLimitStore();
  const result = await checkAuthRateLimit("login", "203.0.113.19", store, 1_000, "r".repeat(32));

  assert.deepEqual(result, { allowed: true, remaining: 9 });
  assert.equal(store.inputs[0]?.windowMs, 15 * 60 * 1000);
  assert.equal(store.inputs[0]?.limit, 10);
  assert.equal(store.inputs[0]?.key.includes("203.0.113.19"), false);
  assert.match(store.inputs[0]?.key ?? "", /^astroprism:auth:login:[a-f0-9]{64}$/);
});

test("auth rate limits reject attempts after the configured threshold", async () => {
  const store = new MemoryRateLimitStore();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await checkAuthRateLimit("login", "198.51.100.8", store, Date.now(), "r".repeat(32));
  }
  await assert.rejects(checkAuthRateLimit("login", "198.51.100.8", store, Date.now(), "r".repeat(32)), AuthRateLimitExceededError);
});

test("registration uses a separate, lower-volume window", async () => {
  const store = new MemoryRateLimitStore();
  await checkAuthRateLimit("registration", null, store, Date.now(), "r".repeat(32));
  assert.equal(store.inputs[0]?.limit, 5);
  assert.equal(store.inputs[0]?.windowMs, 60 * 60 * 1000);
  assert.match(store.inputs[0]?.key ?? "", /^astroprism:auth:registration:/);
});

test("Upstash REST errors fail closed without exposing token details", async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
  const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-test-token";
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "private redis detail" }), { status: 401 });
    const store = new UpstashRestRateLimitStore();
    await assert.rejects(store.consume({ key: "key", now: 1, windowMs: 1000, limit: 5, member: "id" }), (error: unknown) => {
      assert.ok(error instanceof SharedRateLimitUnavailableError);
      assert.equal(error.message.includes("secret-test-token"), false);
      assert.equal(error.message.includes("private redis detail"), false);
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
    if (originalToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
  }
});

test("Upstash REST store sends an atomic sliding-window command with server-only authorization", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  try {
    globalThis.fetch = async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return Response.json({ result: 3 });
    };
    const store = new UpstashRestRateLimitStore("https://redis.example", "server-only-test-token");
    const count = await store.consume({ key: "hashed-key", now: 1_700_000_000_000, windowMs: 900_000, limit: 10, member: "unique-request" });
    assert.equal(count, 3);
    assert.equal(requestUrl, "https://redis.example");
    assert.equal(new Headers(requestInit?.headers).get("authorization"), "Bearer server-only-test-token");
    const command = JSON.parse(String(requestInit?.body)) as string[];
    assert.equal(command[0], "EVAL");
    assert.equal(command[2], "1");
    assert.equal(command[3], "hashed-key");
    assert.equal(command[4], 1_700_000_000_000);
    assert.equal(command[5], 900_000);
    assert.equal(command[6], "unique-request");
    assert.match(command[1] ?? "", /ZREMRANGEBYSCORE/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Upstash REST store rejects non-HTTPS endpoints", () => {
  assert.throws(() => new UpstashRestRateLimitStore("http://redis.example", "token"), SharedRateLimitUnavailableError);
});
