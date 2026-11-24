import { moveDateFormat, moveDateKey } from "../../lib/move-date";

export function MoveDateTime({ date, clock }: { date: Date | null; clock: string | null }) {
  if (!date) return "Ej planerat";
  const day = moveDateKey(date);
  return (
    <time dateTime={clock ? `${day}T${clock}` : day}>
      {moveDateFormat.format(date)}{clock && ` kl. ${clock}`}
    </time>
  );
}
