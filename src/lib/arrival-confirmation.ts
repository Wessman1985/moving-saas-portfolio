import { createHash } from "node:crypto";

export const arrivalTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function hashArrivalToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
