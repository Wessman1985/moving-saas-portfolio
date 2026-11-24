"use client";

import { useState } from "react";
import { createOfferLink } from "./offer-link-action";
import styles from "./job.module.css";

export function OfferLinkButton({ id }: { id: string }) {
  const [link, setLink] = useState("");
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copyOffer() {
    setPending(true);
    setError("");
    setCopied(false);
    try {
      const result = await createOfferLink(id);
      if (!result.path) {
        setError(result.error ?? "Offertlänken kunde inte skapas.");
        return;
      }
      const url = new URL(result.path, window.location.origin).href;
      setLink(url);
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      } catch {
        // The field remains available for manual copying.
      }
    } catch {
      setError("Offertlänken kunde inte skapas. Försök igen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className={styles.actions}>
        <button type="button" disabled={pending} onClick={copyOffer}>{link ? "Skapa ny offertlänk" : "Kopiera offertlänk"}</button>
        {link && <input aria-label="Offertlänk" readOnly value={link} onFocus={event => event.currentTarget.select()} />}
      </div>
      {link && <p role="status">{copied ? "Offertlänken kopierades." : "Kopiera adressen från fältet."} Länken gäller i sju dagar.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
