import { Prisma } from "../../generated/prisma/client";

const PriceDecimal = Prisma.Decimal.clone({ precision: 40 });
type Amount = Prisma.Decimal | string | number;

export function calculatePriceLine(quantity: Amount, unitPrice: Amount, vatPercent: Amount, quantityDivisor = 1) {
  const net = new PriceDecimal(quantity).times(unitPrice).div(quantityDivisor)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const vat = net.times(vatPercent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  return { quantity: new PriceDecimal(quantity).div(quantityDivisor), net, vat, gross: net.plus(vat) };
}

export function sumPriceLines(lines: ReturnType<typeof calculatePriceLine>[]) {
  const total = (field: "net" | "vat" | "gross") =>
    lines.reduce((sum, line) => sum.plus(line[field]), new PriceDecimal(0)).toFixed(2);
  return { net: total("net"), vat: total("vat"), gross: total("gross") };
}
