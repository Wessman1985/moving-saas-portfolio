export const customerFields = [
  ["customerName", "Kundens namn", "text", 200],
  ["billingAddress", "Adress", "text", 200],
  ["billingPostalCode", "Postnummer", "text", 20],
  ["billingCity", "Ort", "text", 100],
  ["phone", "Telefonnummer", "tel", 40],
  ["email", "E-post", "email", 254],
  ["organizationNumber", "Organisationsnummer", "text", 40],
  ["customerReference", "Er referens", "text", 100],
] as const;

export type CustomerField = "customerType" | (typeof customerFields)[number][0];
export type CustomerValues = Partial<Record<CustomerField, string>>;
