import type { ReactNode } from "react";
import styles from "./Message.module.css";

/** What to show in place of content: nothing found, or something went wrong. */
export function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.message}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
