"use server";

import { requireAdmin } from "../../../lib/access";
import { Prisma } from "../../../generated/prisma/client";
import { getPrisma } from "../../../lib/prisma";

export type CustomerMatch = {
  id: string;
  type: "PRIVATE" | "COMPANY";
  name: string;
  bookingWarning: string | null;
  phone: string | null;
  email: string | null;
  billingAddress: string | null;
  billingPostalCode: string | null;
  billingCity: string | null;
  organizationNumber: string | null;
};

type SearchState = { matches?: CustomerMatch[]; more?: boolean; error?: string };

function escapePattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function searchCustomers(archived: boolean, _state: SearchState, form: FormData): Promise<SearchState> {
  await requireAdmin();
  const read = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  };
  const firstName = read("firstName");
  const lastName = read("lastName");
  const address = read("address");
  const city = read("city");
  const organization = read("organizationNumber").replace(/[\s-]/g, "");
  const filters = [firstName, lastName, address, city, organization];
  if (!filters.some((value) => value.length >= 2)) {
    return { error: "Skriv minst två tecken i något sökfält." };
  }
  if (filters.some((value) => value.length > 200) || (organization && !/^\d{2,12}$/.test(organization))) {
    return { error: "Kontrollera sökfälten. Organisationsnummer anges med siffror, med eller utan bindestreck." };
  }

  const conditions: Prisma.Sql[] = [archived
    ? Prisma.sql`"archivedAt" IS NOT NULL`
    : Prisma.sql`"archivedAt" IS NULL`];
  if (firstName) conditions.push(Prisma.sql`regexp_replace(btrim("name"), '[[:space:]]+', ' ', 'g') ILIKE ${escapePattern(firstName) + "%"}`);
  if (lastName) conditions.push(Prisma.sql`
    "type" = 'PRIVATE' AND
    regexp_replace(btrim("name"), '^[^[:space:]]+[[:space:]]*', '') ILIKE ${"%" + escapePattern(lastName) + "%"}`);
  if (address) conditions.push(Prisma.sql`"billingAddress" ILIKE ${"%" + escapePattern(address) + "%"}`);
  if (city) conditions.push(Prisma.sql`"billingCity" ILIKE ${"%" + escapePattern(city) + "%"}`);
  if (organization) conditions.push(Prisma.sql`
    "type" = 'COMPANY' AND regexp_replace("organizationNumber", '[[:space:]-]+', '', 'g') LIKE ${organization + "%"}`);

  try {
    const matches = await getPrisma().$queryRaw<CustomerMatch[]>(Prisma.sql`
      SELECT "id", "type", "name", "phone", "email", "billingAddress", "billingPostalCode", "billingCity", "organizationNumber", "bookingWarning"
      FROM "Customer"
      WHERE ${Prisma.join(conditions, " AND ")}
      ORDER BY "name", "id"
      LIMIT 26
    `);
    return { matches: matches.slice(0, 25), more: matches.length > 25 };
  } catch (error) {
    console.error("Kunde inte söka efter kunder", error);
    return { error: "Kundsökningen misslyckades. Försök igen." };
  }
}
