import bcrypt from "bcrypt";

const passwordHashCost = 12;

export function hashAccountPassword(password: string): Promise<string> {
  return bcrypt.hash(password, passwordHashCost);
}
