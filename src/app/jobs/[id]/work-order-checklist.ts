export const standardChecklist = [
  { label: "Lastning klar", position: 0 },
  { label: "Lossning klar", position: 2 },
] as const;

export function standardChecklistKey(position: number) {
  return `standard-${position}`;
}
