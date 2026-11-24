import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { getPrisma } from "./prisma";
import { activeTemporaryRole, isAdmin } from "./user-role";

export const getViewer = cache(async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, role: true, temporaryRole: true, temporaryRoleUntil: true, archivedAt: true, vehicleAccessId: true },
  });
  if (!user || user.archivedAt) return null;
  return { id: user.id, name: user.name, permanentRole: user.role, role: activeTemporaryRole(user) ?? user.role, vehicleAccessId: user.vehicleAccessId };
});

export async function requireViewer() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.role === "vehicle") redirect("/vehicle-view");
  return viewer;
}

export async function requireVehicleAccount() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.role !== "vehicle" || !viewer.vehicleAccessId) {
    redirect(isAdmin(viewer.role) ? "/admin" : "/my-jobs");
  }
  return viewer.vehicleAccessId;
}

export async function requireAdmin() {
  const viewer = await requireViewer();
  if (!isAdmin(viewer.role)) redirect("/my-jobs");
  return viewer;
}

export async function requireSuperadmin() {
  const viewer = await requireAdmin();
  if (viewer.role !== "superadmin" || viewer.permanentRole !== "superadmin") redirect("/staff");
  return viewer;
}
