"use server";

import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { Prisma } from "../../generated/prisma/client";
import { createCredentialUser, prepareCredentials } from "../../lib/credentials";
import { getPrisma } from "../../lib/prisma";

export async function createFirstAdmin(_previous: { error?: string }, form: FormData) {
  const secret = process.env.BOOTSTRAP_ADMIN_TOKEN?.trim();
  const submitted = form.get("setupToken");
  if (!secret || secret.length < 32 || typeof submitted !== "string" ||
      Buffer.byteLength(submitted) !== Buffer.byteLength(secret) ||
      !timingSafeEqual(Buffer.from(secret), Buffer.from(submitted))) {
    return { error: "Kontrollera startnyckeln." };
  }

  try {
    const credentials = await prepareCredentials(form);
    if (!credentials) return { error: "Ange namn, giltig e-post och ett lösenord på 12–128 tecken." };
    const created = await getPrisma().$transaction(async (tx) => {
      if (await tx.user.findFirst({ where: { role: { in: ["admin", "superadmin"] } }, select: { id: true } })) return false;
      await createCredentialUser(tx, credentials, "superadmin");
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!created) return { error: "En administratör finns redan." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "E-postadressen används redan. Välj en annan adress för administratören." };
    }
    return { error: "Kontot kunde inte skapas. Kontrollera om en administratör redan finns." };
  }
  redirect("/login");
}
