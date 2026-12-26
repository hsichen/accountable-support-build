import { PRIORITIES, type Priority, type Status } from "../api";
import styles from "./Badges.module.css";

const STATUS_STYLES: Record<Status, string | undefined> = {
  New: styles.new,
  Open: styles.open,
  "Waiting on customer": styles.waiting,
  Solved: styles.solved,
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`${styles.status} ${STATUS_STYLES[status]}`}>{status}</span>;
}

/** Bars that fill up as the priority rises. Urgent is also in the alert color. */
export function PriorityLabel({ priority }: { priority: Priority }) {
  const level = PRIORITIES.indexOf(priority);
  return (
    <span className={`${styles.priority} ${priority === "Urgent" ? styles.urgent : ""}`}>
      <span className={styles.bars} aria-hidden>
        {PRIORITIES.map((name, index) => (
          <span key={name} className={index <= level ? styles.filled : undefined} />
        ))}
      </span>
      {priority}
    </span>
  );
}
