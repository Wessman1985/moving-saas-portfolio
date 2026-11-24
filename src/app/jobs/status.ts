import type { JobStatus, QuoteStatus } from "../../generated/prisma/enums";

export const jobStatusLabels = {
  QUOTE: "Offert",
  WORK_ORDER: "Arbetsorder",
  COMPLETED: "Utförd",
  APPROVED: "Godkänd",
  INVOICE_READY: "Fakturaunderlag",
} satisfies Record<JobStatus, string>;

export const quoteStatusLabels = {
  DRAFT: "Utkast",
  SENT: "Skickad",
  ACCEPTED: "Accepterad",
} satisfies Record<QuoteStatus, string>;

export const jobIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
