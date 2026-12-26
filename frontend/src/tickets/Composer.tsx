import { useState, type FormEvent } from "react";
import type { MessageKind, Person } from "../api";
import { Button } from "../components/Button";
import styles from "./Composer.module.css";
import { useAddEntry } from "./queries";

const KINDS: { kind: MessageKind; label: string; placeholder: string; submit: string }[] = [
  {
    kind: "reply",
    label: "Reply",
    placeholder: "Write a reply to the customer",
    submit: "Add reply",
  },
  {
    kind: "note",
    label: "Internal note",
    placeholder: "Write a note that only the team sees",
    submit: "Add note",
  },
  {
    kind: "customer",
    label: "Customer's answer",
    placeholder: "Paste their email, or write what they said on the phone",
    submit: "Add answer",
  },
];

interface ComposerProps {
  ticketId: string;
  assignee: Person | null;
}

/** Adds a reply, an internal note or the customer's answer to the conversation. */
export function Composer({ ticketId, assignee }: ComposerProps) {
  const [chosen, setChosen] = useState(KINDS[0]!);
  const [body, setBody] = useState("");
  const addEntry = useAddEntry(ticketId);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (addEntry.isPending || !body.trim()) return;
    addEntry.mutate({ kind: chosen.kind, body: body.trim() }, { onSuccess: () => setBody("") });
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Add to the conversation"
      className={`${styles.composer} ${chosen.kind === "note" ? styles.note : ""}`}
    >
      <div className={styles.kinds} role="group" aria-label="What to add">
        {KINDS.map((option) => (
          <button
            key={option.kind}
            type="button"
            aria-pressed={option === chosen}
            onClick={() => setChosen(option)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <textarea
        aria-label={chosen.label}
        placeholder={chosen.placeholder}
        rows={5}
        maxLength={10_000}
        value={body}
        readOnly={addEntry.isPending}
        onChange={(event) => setBody(event.target.value)}
      />
      {addEntry.isError && (
        <p role="alert" className={styles.problem}>
          This wasn't added. Check Support is running and try again.
        </p>
      )}
      <div className={styles.actions}>
        <p>
          {chosen.kind !== "customer" &&
            (assignee
              ? `Written as ${assignee.name}`
              : "Nobody is assigned, so this will show as Support team")}
        </p>
        <Button type="submit" variant="primary" disabled={addEntry.isPending || !body.trim()}>
          {chosen.submit}
        </Button>
      </div>
    </form>
  );
}
