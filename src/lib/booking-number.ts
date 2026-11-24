export function formatBookingNumber(number: number) {
  return `FL-${String(number).padStart(6, "0")}`;
}

export function parseBookingNumber(value: string | string[] | undefined) {
  if (typeof value !== "string") return null;
  const match = /^(?:FL-)?(\d{1,10})$/i.exec(value.trim());
  const number = match ? Number(match[1]) : 0;
  return number > 0 && number <= 2147483647 ? number : null;
}
