export type UserRole = "customer" | "admin";
export type AccountStatus = "active" | "suspended";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  accountStatus: AccountStatus;
}

export interface AuthCredential extends AuthUser {
  passwordHash: string;
}

export interface NewCustomer {
  fullName: string;
  email: string;
  passwordHash: string;
}

export interface AuthRepository {
  registerCustomer(customer: NewCustomer): Promise<void>;
  findCredentialsByEmail(email: string): Promise<AuthCredential | null>;
  findUserById(id: string): Promise<AuthUser | null>;
}

export class AuthError extends Error {
  readonly status: 400 | 401 | 403;

  constructor(status: 400 | 401 | 403, message: string) {
    super(message);
    this.status = status;
    this.name = "AuthError";
  }
}
