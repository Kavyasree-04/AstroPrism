import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { AppError } from "../utils/app-error.js";
import type { AuthRepository, AuthUser, NewCustomer } from "./auth-repository.js";
import { hashAccountPassword } from "./password-hash.js";

const tokenIssuer = "astroprism-api";
const tokenAudience = "astroprism-client";
const userIdSchema = z.uuid();
const accessTokenTtls = ["5m", "10m", "15m", "30m"] as const;
export type AccessTokenTtl = (typeof accessTokenTtls)[number];

export interface AuthServiceOptions {
  jwtSecret: string;
  tokenTtl: AccessTokenTtl;
}

export interface RegistrationInput {
  fullName: string;
  email: string;
  password: string;
}

const genericLoginError = () => new AppError(401, "Email or password is incorrect");
let dummyPasswordHash: Promise<string> | undefined;

function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHash ??= hashAccountPassword(randomBytes(32).toString("hex"));
  return dummyPasswordHash;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly options: AuthServiceOptions,
  ) {
    if (Buffer.byteLength(options.jwtSecret, "utf8") < 32) {
      throw new Error("AUTH_JWT_SECRET must contain at least 32 bytes");
    }
    if (!accessTokenTtls.includes(options.tokenTtl)) {
      throw new Error("JWT access token lifetime is not allowed");
    }
  }

  get tokenTtl(): AccessTokenTtl {
    return this.options.tokenTtl;
  }

  async registerCustomer(input: RegistrationInput): Promise<void> {
    const customer: NewCustomer = {
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: await hashAccountPassword(input.password),
    };

    try {
      await this.repository.registerCustomer(customer);
    } catch (error) {
      // Duplicate addresses receive exactly the same public response as new ones.
      if (!isUniqueViolation(error)) throw error;
    }
  }

  async login(email: string, password: string): Promise<{ user: AuthUser; accessToken: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.repository.findCredentialsByEmail(normalizedEmail);
    const hash = user?.passwordHash ?? (await getDummyPasswordHash());
    const passwordMatches = await bcrypt.compare(password, hash);

    if (!user || !passwordMatches || user.accountStatus !== "active") {
      throw genericLoginError();
    }

    const accessToken = this.createAccessToken(user.id);
    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        accountStatus: user.accountStatus,
      },
      accessToken,
    };
  }

  async getCurrentUser(id: string): Promise<AuthUser> {
    const user = await this.repository.findUserById(id);
    if (!user) throw new AppError(401, "Authentication is required");
    if (user.accountStatus !== "active") throw new AppError(403, "This account is not active");
    return user;
  }

  createAccessToken(userId: string): string {
    if (!userIdSchema.safeParse(userId).success) throw new Error("Cannot issue a token for an invalid user ID");
    return jwt.sign({}, this.options.jwtSecret, {
      algorithm: "HS256",
      subject: userId,
      issuer: tokenIssuer,
      audience: tokenAudience,
      expiresIn: this.options.tokenTtl as SignOptions["expiresIn"],
    });
  }

  verifyAccessToken(token: string): string {
    try {
      const payload = jwt.verify(token, this.options.jwtSecret, {
        algorithms: ["HS256"],
        issuer: tokenIssuer,
        audience: tokenAudience,
      });
      if (typeof payload === "string" || !userIdSchema.safeParse(payload.sub).success) {
        throw genericLoginError();
      }
      return payload.sub as string;
    } catch {
      throw new AppError(401, "Authentication is required");
    }
  }
}
