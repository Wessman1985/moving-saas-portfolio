import { Badge } from "../../components/ui/badge";
import type { JobStatus, QuoteStatus } from "../../generated/prisma/enums";
import styles from "../overview.module.css";
import { jobStatusLabels, quoteStatusLabels } from "./status";

export function JobStatusBadge({ status, quoteStatus }: { status: JobStatus; quoteStatus?: QuoteStatus }) {
  return (
    <Badge className={styles.status} data-status={status}>
      {jobStatusLabels[status]}
      {status === "QUOTE" && quoteStatus && ` · ${quoteStatusLabels[quoteStatus]}`}
    </Badge>
  );
}
