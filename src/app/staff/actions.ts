"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "../../generated/prisma/client";
import { requireAdmin, requireSuperadmin } from "../../lib/access";
import { createCredentialUser, prepareCredentials } from "../../lib/credentials";
import { getPrisma } from "../../lib/prisma";
import { activeTemporaryRole } from "../../lib/user-role";

const stockholmClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit",
});

function parseRoleExpiry(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const localClock = value.replace("T", " ");
  const matches = ["+01:00", "+02:00"].map(offset => new Date(value + offset)).filter(
    date => Number.isFinite(date.getTime()) && stockholmClock.format(date) === localClock,
  );
  return matches.length === 1 ? matches[0] : null;
}

export async function changeRole(id: string, _previous: { error?: string; message?: string }, form: FormData) {
  const viewer = await requireSuperadmin();
  if (viewer.id === id) {
    return { error: "Du kan ändra andra användares roller." };
  }

  const kind = form.get("kind");
  const role = form.get("role");
  const expiresAt = kind === "temporary" ? parseRoleExpiry(String(form.get("expiresAt") ?? "")) : null;
  if (kind !== "revoke" && (kind !== "fixed" && kind !== "temporary"
    || role !== "admin" && role !== "staff" && !(kind === "fixed" && role === "superadmin"))) {
    return { error: "Välj typ av ändring och roll." };
  }
  if (kind === "temporary" && (!expiresAt || expiresAt <= new Date())) {
    return { error: "Välj ett entydigt datum och klockslag i framtiden (svensk tid)." };
  }

  try {
    const error = await getPrisma().$transaction(async tx => {
      const actor = await tx.user.findUnique({ where: { id: viewer.id } });
      if (actor?.role !== "superadmin" || actor.archivedAt || activeTemporaryRole(actor)) {
        return "Du har inte längre behörighet att ändra roller.";
      }
      const target = await tx.user.findUnique({ where: { id } });
      if (!target || target.archivedAt || target.role === "vehicle") return "Kontot måste vara ett aktivt personalkonto för att byta roll.";
      if (kind === "temporary" && target.role === "superadmin") return "Superadmins roll kan bara ändras som fast roll.";
      if (expiresAt && expiresAt <= new Date()) return "Sluttiden har passerat.";
      if (kind === "revoke" && !activeTemporaryRole(target)) return "Den tillfälliga rollen har redan upphört.";
      if (kind === "temporary" && role === target.role) return "Välj en roll som skiljer sig från den fasta rollen.";

      const newRole = role === "superadmin" ? "superadmin" : role === "admin" ? "admin" : "staff";
      await tx.user.update({
        where: { id },
        data: {
          role: kind === "fixed" ? newRole : target.role,
          temporaryRole: kind === "temporary" ? newRole : null,
          temporaryRoleUntil: expiresAt,
        },
      });
      await tx.userRoleChange.create({
        data: { actorId: viewer.id, userId: id, kind: String(kind), role: kind === "revoke" ? target.role : newRole, expiresAt },
      });
      return null;
    }, { isolationLevel: "Serializable" });
    if (error) return { error };
  } catch {
    return { error: "Rolländringen kunde inte sparas. Ladda om sidan och försök igen." };
  }

  revalidatePath("/", "layout");
  return { message: "Rollen uppdaterades." };
}

export async function createStaff(_previous: { error?: string; message?: string }, form: FormData) {
  await requireAdmin();
  try {
    const credentials = await prepareCredentials(form);
    if (!credentials) return { error: "Ange namn, giltig e-post och ett lösenord på 12–128 tecken." };
    await createCredentialUser(getPrisma(), credentials, "staff");
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "E-postadressen används redan." };
    }
    return { error: "Personalkontot kunde inte skapas. Försök igen." };
  }

  revalidatePath("/staff");
  return { message: "Personalkontot skapades." };
}
