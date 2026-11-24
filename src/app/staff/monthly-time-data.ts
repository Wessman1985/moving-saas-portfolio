import { getPrisma } from "../../lib/prisma";
import type { Prisma } from "../../generated/prisma/client";

export function staffReportJobs(id: string, range: { gte: Date; lt: Date }, db: Pick<Prisma.TransactionClient, "job"> = getPrisma()) {
  return db.job.findMany({
    where: {
      assignedStaff: { some: { id } },
      completedAt: { not: null },
      OR: [{ scheduledAt: range }, { unloadingAt: range }, { completedAt: range }],
    },
    select: {
      id: true, bookingNumber: true, title: true, completedAt: true, scheduledAt: true, unloadingAt: true,
      timeReports: { where: { userId: id }, select: { workedMinutes: true, signedAt: true, isDraft: true } },
    },
  });
}
