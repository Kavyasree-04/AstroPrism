import "server-only";
import type { Pool } from "pg";
import { getDatabasePool } from "../db.ts";
import type { AuthCredential, AuthRepository, AuthUser, NewCustomer } from "./types.ts";

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: AuthUser["role"];
  account_status: AuthUser["accountStatus"];
  password_hash?: string;
}

function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    accountStatus: row.account_status,
  };
}

export class PostgresAuthRepository implements AuthRepository {
  private readonly pool: Pick<Pool, "query">;

  constructor(pool: Pick<Pool, "query"> = getDatabasePool()) {
    this.pool = pool;
  }

  async registerCustomer(customer: NewCustomer): Promise<void> {
    await this.pool.query(
      "SELECT public.register_customer($1, $2, $3)",
      [customer.email, customer.passwordHash, customer.fullName],
    );
  }

  async findCredentialsByEmail(email: string): Promise<AuthCredential | null> {
    const result = await this.pool.query<UserRow>(
      `SELECT id, email, full_name, role, account_status, password_hash
       FROM public.users
       WHERE lower(email) = $1
       LIMIT 1`,
      [email],
    );
    const row = result.rows[0];
    if (!row?.password_hash) return null;
    return { ...toAuthUser(row), passwordHash: row.password_hash };
  }

  async findUserById(id: string): Promise<AuthUser | null> {
    const result = await this.pool.query<UserRow>(
      `SELECT id, email, full_name, role, account_status
       FROM public.users
       WHERE id = $1
       LIMIT 1`,
      [id],
    );
    const row = result.rows[0];
    return row ? toAuthUser(row) : null;
  }
}
