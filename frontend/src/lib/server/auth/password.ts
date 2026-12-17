import "server-only";
import bcrypt from "bcrypt";

const passwordHashCost = 12;

export function hashAccountPassword(password: string): Promise<string> {
  return bcrypt.hash(password, passwordHashCost);
}

export function verifyAccountPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}
