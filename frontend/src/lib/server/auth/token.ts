import "server-only";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";

export const tokenIssuer = "astroprism-api";
export const tokenAudience = "astroprism-client";
export const accessTokenTtls = ["5m", "10m", "15m", "30m"] as const;
export type AccessTokenTtl = (typeof accessTokenTtls)[number];

const userIdSchema = z.uuid();

export function getAuthConfiguration(): { jwtSecret: string; tokenTtl: AccessTokenTtl } {
  const jwtSecret = process.env.AUTH_JWT_SECRET;
  const tokenTtl = process.env.JWT_ACCESS_TOKEN_TTL ?? "15m";
  if (!jwtSecret || Buffer.byteLength(jwtSecret, "utf8") < 32) {
    throw new Error("AUTH_JWT_SECRET must contain at least 32 bytes.");
  }
  if (!accessTokenTtls.includes(tokenTtl as AccessTokenTtl)) {
    throw new Error("JWT_ACCESS_TOKEN_TTL is not an allowed access-token lifetime.");
  }
  return { jwtSecret, tokenTtl: tokenTtl as AccessTokenTtl };
}

export function signAccessToken(userId: string, secret: string, tokenTtl: AccessTokenTtl): string {
  if (!userIdSchema.safeParse(userId).success) throw new Error("Cannot issue a token for an invalid user ID.");
  return jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: userId,
    issuer: tokenIssuer,
    audience: tokenAudience,
    expiresIn: tokenTtl as SignOptions["expiresIn"],
  });
}

export function verifyAccessToken(token: string, secret: string): string {
  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: tokenIssuer,
      audience: tokenAudience,
    });
    if (typeof payload === "string" || !userIdSchema.safeParse(payload.sub).success) {
      throw new Error("Invalid session");
    }
    return payload.sub as string;
  } catch {
    throw new Error("Authentication is required.");
  }
}

export function tokenTtlSeconds(tokenTtl: AccessTokenTtl): number {
  return Number(tokenTtl.slice(0, -1)) * 60;
}
