import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

function bankKey() {
  const secret = process.env.STAFF_BANK_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("En giltig krypteringsnyckel saknas.");
  return Buffer.from(hkdfSync("sha256", secret, "", "moving-saas/staff-bank-v1", 32));
}

export function encryptBankDetails(userId: string, clearing: string, account: string) {
  if (!clearing && !account) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", bankKey(), iv);
  cipher.setAAD(Buffer.from(userId));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify({ clearing, account }), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

export function decryptBankDetails(userId: string, value: string | null | undefined): { clearing: string; account: string } {
  if (!value) return { clearing: "", account: "" };
  const bytes = Buffer.from(value, "base64");
  const decipher = createDecipheriv("aes-256-gcm", bankKey(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(userId));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8"));
}
