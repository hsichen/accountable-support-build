import { useId, type ReactNode } from "react";
import styles from "./Panel.module.css";

/** A white panel with a small heading, such as those beside a ticket's conversation. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}
