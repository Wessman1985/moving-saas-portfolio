import type { UserRole } from "../generated/prisma/enums";

export function isAdmin(role: UserRole | null | undefined) {
  return role === "admin" || role === "superadmin";
}

export function hasStaffAccess(viewer: { role: UserRole; permanentRole: UserRole }) {
  return viewer.role === "staff" || viewer.permanentRole === "staff";
}

export function activeTemporaryRole(user: {
  temporaryRole: UserRole | null;
  temporaryRoleUntil: Date | null;
}, now = new Date()) {
  return user.temporaryRoleUntil && user.temporaryRoleUntil > now ? user.temporaryRole : null;
}
