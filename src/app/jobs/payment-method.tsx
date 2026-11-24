import type { PaymentMethod } from "../../generated/prisma/enums";

export const paymentLabels = {
  INVOICE_10_DAYS: "Faktura · 10 dagar",
  SWISH_ON_SITE: "Swish på plats efter utförd flytt",
  CARD_ON_SITE: "Bankkort på plats efter utförd flytt",
} satisfies Record<PaymentMethod, string>;

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === "string" && Object.hasOwn(paymentLabels, value);
}

export function PaymentOptions() {
  return <>
    <option value="">Välj betalningssätt</option>
    {Object.entries(paymentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </>;
}
