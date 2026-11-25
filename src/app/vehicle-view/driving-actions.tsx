import { Button } from "../../components/ui/button";
import styles from "./vehicle-view.module.css";

export function Navigate({ address, label }: { address: string; label: string }) {
  const destination = address.trim();
  if (!destination) return null;
  const params = new URLSearchParams({ api: "1", destination, travelmode: "driving", dir_action: "navigate" });
  return <Button asChild className={styles.button}><a href={`https://www.google.com/maps/dir/?${params}`}>{label}</a></Button>;
}

export function CallCustomer({ phone }: { phone: string | null }) {
  if (!phone?.trim()) return <p>Telefonnummer saknas.</p>;
  const number = phone.trim().replace(/[\s().-]/g, "");
  return /^\+?\d{3,20}$/.test(number) ? (
    <Button asChild variant="outline" className={`${styles.button} ${styles.secondary}`}>
      <a href={`tel:${number}`}>Ring kunden · {phone}</a>
    </Button>
  ) : <p>Telefon {phone}</p>;
}
