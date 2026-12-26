import { useId, type ReactNode } from "react";
import styles from "./Field.module.css";

/** A form field with its label above it. Give the id to the input. */
export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  );
}
