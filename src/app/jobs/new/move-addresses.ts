const labels = [
  ["Gatuadress", 200],
  ["Postnummer", 20],
  ["Ort", 100],
] as const;

export const moveAddressGroups = [
  { phase: "loading", label: "Flytt från", fields: ["fromStreet", "fromPostalCode", "fromCity"] },
  { phase: "unloading", label: "Flytt till", fields: ["toStreet", "toPostalCode", "toCity"] },
] as const;

export const moveAddressFields = moveAddressGroups.flatMap(({ fields }) =>
  fields.map((name, index) => ({ name, label: labels[index][0], maxLength: labels[index][1] })),
);

export function formatMoveAddress(street: string, postalCode: string, city: string) {
  return `${street}, ${postalCode} ${city}`;
}
