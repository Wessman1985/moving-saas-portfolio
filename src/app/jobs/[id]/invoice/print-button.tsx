"use client";

export function PrintButton() {
  return <button type="button" onClick={() => window.print()}>Skriv ut eller spara som PDF</button>;
}
