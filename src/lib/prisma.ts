import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: { client: PrismaClient; clientClass: typeof PrismaClient };
};

export function getPrisma() {
  const cached = globalForPrisma.prisma;
  if (cached?.clientClass === PrismaClient) return cached.client;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });
  globalForPrisma.prisma = { client: prisma, clientClass: PrismaClient };
  return prisma;
}
