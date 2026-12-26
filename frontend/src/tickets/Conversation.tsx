import { ArrowRightLeft, Lock } from "lucide-react";
import type { ChangeEntry, Entry, MessageEntry } from "../api";
import { TimeAgo } from "../components/TimeAgo";
import styles from "./Conversation.module.css";

interface ConversationProps {
  entries: Entry[];
  /** The contact who raised the ticket. */
  customer: string;
}

export function Conversation({ entries, customer }: ConversationProps) {
  return (
    <ol className={styles.entries} aria-label="Conversation">
      {entries.map((entry) => (
        <li key={entry.id}>
          {entry.kind === "change" ? (
            <Change entry={entry} />
          ) : (
            <MessageCard entry={entry} customer={customer} />
          )}
        </li>
      ))}
    </ol>
  );
}

const LABELS = { customer: "Customer", reply: "Reply", note: "Internal note" };

function MessageCard({ entry, customer }: { entry: MessageEntry; customer: string }) {
  const author = entry.kind === "customer" ? customer : (entry.author?.name ?? "Support team");
  return (
    <article className={`${styles.message} ${styles[entry.kind]}`}>
      <span className={styles.avatar} aria-hidden>
        {initials(author)}
      </span>
      <div className={styles.content}>
        <header>
          <span className={styles.author}>{author}</span>
          <span className={styles.label}>
            {entry.kind === "note" && <Lock size={13} aria-hidden />}
            {LABELS[entry.kind]}
          </span>
          <span className={styles.time}>
            <TimeAgo at={entry.created_at} />
          </span>
        </header>
        <p className={styles.body}>{entry.body}</p>
      </div>
    </article>
  );
}

function Change({ entry }: { entry: ChangeEntry }) {
  return (
    <p className={styles.change}>
      <ArrowRightLeft size={14} aria-hidden />
      <span>{describe(entry)}</span>
      <TimeAgo at={entry.created_at} />
    </p>
  );
}

function describe({ field, old_value: before, new_value: after }: ChangeEntry) {
  if (field !== "assignee") {
    return (
      <>
        {field === "status" ? "Status" : "Priority"} changed from {before} to <b>{after}</b>
      </>
    );
  }
  if (after === null) return <>Unassigned from {before}</>;
  return (
    <>
      {before === null ? "Assigned" : `Reassigned from ${before}`} to <b>{after}</b>
    </>
  );
}

function initials(name: string): string {
  const words = name.split(" ");
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? (words.at(-1)?.[0] ?? "") : ""}`.toUpperCase();
}
