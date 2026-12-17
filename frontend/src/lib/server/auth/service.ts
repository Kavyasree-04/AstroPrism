import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { AuthError, type AuthRepository, type AuthUser } from "./types.ts";
import { hashAccountPassword, verifyAccountPassword } from "./password.ts";
import { accessTokenTtls, signAccessToken, verifyAccessToken, type AccessTokenTtl } from "./token.ts";
import { parseLoginInput, parseRegistrationInput, type LoginInput, type RegistrationInput } from "./validation.ts";

export interface AuthServiceOptions {
  jwtSecret: string;
  tokenTtl: AccessTokenTtl;
}

const genericLoginError = () => new AuthError(401, "Email or password is incorrect.");
let dummyPasswordHash: Promise<string> | undefined;

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export class AuthService {
  private readonly repository: AuthRepository;
  private readonly options: AuthServiceOptions;

  constructor(
    repository: AuthRepository,
    options: AuthServiceOptions,
  ) {
    this.repository = repository;
    this.options = options;
    if (Buffer.byteLength(options.jwtSecret, "utf8") < 32) {
      throw new Error("AUTH_JWT_SECRET must contain at least 32 bytes.");
    }
    if (!accessTokenTtls.includes(options.tokenTtl)) {
      throw new Error("JWT access token lifetime is not allowed.");
    }
  }

  get tokenTtl(): AccessTokenTtl {
    return this.options.tokenTtl;
  }

  async registerCustomer(input: RegistrationInput): Promise<void> {
    const parsed = parseRegistrationInput(input);
    if (!parsed.success) throw new AuthError(400, "Registration details are invalid.");
    const customer = {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      passwordHash: await hashAccountPassword(parsed.data.password),
    };
    try {
      // The SECURITY DEFINER function creates the customer and its one-time
      // introductory entitlement. Public signup never accepts a role.
      await this.repository.registerCustomer(customer);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }

  async login(input: LoginInput): Promise<{ user: AuthUser; accessToken: string }> {
    const parsed = parseLoginInput(input);
    if (!parsed.success) throw new AuthError(400, "Login details are invalid.");
    const { email, password } = parsed.data;
    const user = await this.repository.findCredentialsByEmail(email);
    const hash = user?.passwordHash ?? await getDummyPasswordHash();
    const passwordMatches = await verifyAccountPassword(password, hash);

    if (!user || !passwordMatches || user.accountStatus !== "active") {
      throw genericLoginError();
    }

    return {
      user: toPublicUser(user),
      accessToken: signAccessToken(user.id, this.options.jwtSecret, this.options.tokenTtl),
    };
  }

  async getCurrentUserFromToken(token: string): Promise<AuthUser> {
    let userId: string;
    try {
      userId = verifyAccessToken(token, this.options.jwtSecret);
    } catch {
      throw new AuthError(401, "Authentication is required.");
    }
    const user = await this.repository.findUserById(userId);
    if (!user) throw new AuthError(401, "Authentication is required.");
    if (user.accountStatus !== "active") throw new AuthError(403, "This account is not active.");
    return user;
  }
}

function toPublicUser(user: AuthUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    accountStatus: user.accountStatus,
  };
}

async function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHash ??= bcrypt.hash(randomBytes(32).toString("hex"), 12);
  return dummyPasswordHash;
}
