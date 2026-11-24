import styles from "./customer-warning.module.css";

export function CustomerWarning({ note }: { note: string | null | undefined }) {
  if (!note) return null;
  return <span className={styles.warning}><strong>Bokningsvarning</strong> · {note}</span>;
}
