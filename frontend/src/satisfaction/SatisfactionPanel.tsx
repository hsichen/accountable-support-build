import type { Ticket } from "../api";
import { Panel } from "../components/Panel";
import { Stars } from "../components/Stars";
import { TimeAgo } from "../components/TimeAgo";
import styles from "./SatisfactionPanel.module.css";

/** On a ticket's page: the customer's rating, and the link where they give it. */
export function SatisfactionPanel({ ticket }: { ticket: Ticket }) {
  const { id, status, rating } = ticket;
  const isSolved = status === "Solved";
  // A ticket opened again after it was rated keeps its rating
  if (!isSolved && !rating) return null;

  const link = `${window.location.origin}/satisfaction/${id}`;
  return (
    <Panel title="Customer satisfaction">
      {rating ? (
        <div className={styles.rating}>
          <p className={styles.score}>
            <Stars score={rating.score} size={20} />
            <span className={styles.secondary}>
              <TimeAgo at={rating.created_at} />
            </span>
          </p>
          {rating.comment && <p className={styles.comment}>{rating.comment}</p>}
        </div>
      ) : (
        <p className={styles.secondary}>Not rated yet.</p>
      )}
      {isSolved && (
        <div>
          <p className={styles.secondary}>Link for the customer</p>
          <a href={link} target="_blank" rel="noreferrer" className={styles.link}>
            {link}
          </a>
        </div>
      )}
    </Panel>
  );
}
