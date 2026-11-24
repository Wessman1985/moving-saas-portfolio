import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { Prisma } from "../generated/prisma/client";
import type { UserRole } from "../generated/prisma/enums";

export async function prepareCredentials(form: FormData) {
  const rawName = form.get("name");
  const rawEmail = form.get("email");
  const password = form.get("password");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" || password.length < 12 || password.length > 128) return null;
  return { name, email, password: await hashPassword(password) };
}

export async function createCredentialUser(
  db: Pick<Prisma.TransactionClient, "user">,
  credentials: NonNullable<Awaited<ReturnType<typeof prepareCredentials>>>,
  role: Exclude<UserRole, "vehicle"> | { vehicleId: string },
) {
  const id = randomUUID();
  const { name, email, password } = credentials;
  return db.user.create({
    data: {
      id, name, email,
      ...(typeof role === "string" ? { role } : { role: "vehicle" as const, vehicleAccessId: role.vehicleId }),
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password } },
    },
    select: { id: true },
  });
}
