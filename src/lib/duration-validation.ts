import { z } from "zod";
import { parseDuration } from "./duration";

export function durationSchema(maxMinutes: number) {
  return z.tuple([z.string(), z.string()]).transform(([hours, minutes], context) => {
    const duration = parseDuration(hours, minutes, maxMinutes);
    if (duration !== undefined) return duration;
    context.addIssue({ code: "custom", message: "Ange hela timmar och 0–59 minuter." });
    return z.NEVER;
  });
}

export function readValidatedDuration(form: FormData, hoursName: string, minutesName: string, maxMinutes: number) {
  const result = durationSchema(maxMinutes).safeParse([form.get(hoursName) ?? "", form.get(minutesName) ?? ""]);
  return result.success ? result.data : undefined;
}
