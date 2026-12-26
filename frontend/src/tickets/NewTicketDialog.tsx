import { useEffect, useRef, useState, type FormEvent } from "react";
import { PRIORITIES, type Priority, type Ticket } from "../api";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { useOrganizations, useTeam } from "../queries";
import styles from "./NewTicketDialog.module.css";
import { useAddTicket } from "./queries";

interface NewTicketDialogProps {
  onClose: () => void;
  onAdded: (ticket: Ticket) => void;
}

export function NewTicketDialog({ onClose, onAdded }: NewTicketDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const team = useTeam();
  const organizations = useOrganizations();
  const addTicket = useAddTicket();
  const [blank, setBlank] = useState<string | null>(null);

  useEffect(() => dialog.current?.showModal(), []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (addTicket.isPending) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name)).trim();
    // The browser stops empty fields, but not ones with only spaces
    if (!text("subject") || !text("message")) {
      setBlank(text("subject") ? "Add the customer's message." : "Add a subject.");
      return;
    }
    setBlank(null);
    addTicket.mutate(
      {
        subject: text("subject"),
        message: text("message"),
        contact_id: Number(text("contact")),
        priority: text("priority") as Priority,
        assignee_id: text("assignee") ? Number(text("assignee")) : null,
      },
      { onSuccess: onAdded },
    );
  }

  const problem =
    blank ??
    (addTicket.isError ? "The ticket wasn't added. Check Support is running and try again." : null);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="new-ticket-title"
      onClose={onClose}
    >
      <form onSubmit={submit} className={styles.form}>
        <h2 id="new-ticket-title">New ticket</h2>
        <Field label="Customer">
          {(id) => (
            <select id={id} name="contact" required defaultValue="">
              <option value="" disabled>
                Choose who raised it
              </option>
              {organizations.data?.map((organization) => (
                <optgroup key={organization.id} label={organization.name}>
                  {organization.contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.name}, {organization.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
        </Field>
        <Field label="Subject">
          {(id) => <input id={id} name="subject" required maxLength={200} autoComplete="off" />}
        </Field>
        <Field label="Customer's message">
          {(id) => (
            <textarea
              id={id}
              name="message"
              required
              maxLength={10_000}
              rows={6}
              placeholder="Paste their email, or write what they said on the phone"
            />
          )}
        </Field>
        <div className={styles.pair}>
          <Field label="Priority">
            {(id) => (
              <select id={id} name="priority" defaultValue="Normal">
                {PRIORITIES.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Assignee">
            {(id) => (
              <select id={id} name="assignee" defaultValue="">
                <option value="">Unassigned</option>
                {team.data?.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        {problem && (
          <p role="alert" className={styles.problem}>
            {problem}
          </p>
        )}
        <div className={styles.actions}>
          <Button onClick={() => dialog.current?.close()}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={addTicket.isPending}>
            Add ticket
          </Button>
        </div>
      </form>
    </dialog>
  );
}
