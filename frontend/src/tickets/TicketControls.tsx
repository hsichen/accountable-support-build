import { PRIORITIES, STATUSES, type Priority, type Status, type Ticket } from "../api";
import { Field } from "../components/Field";
import { Panel } from "../components/Panel";
import { useTeam } from "../queries";
import { useChangeTicket } from "./queries";
import styles from "./TicketControls.module.css";

/** Changes the status, priority or assignee as soon as one is chosen. */
export function TicketControls({ ticketId, ticket }: { ticketId: string; ticket: Ticket }) {
  const team = useTeam();
  const change = useChangeTicket(ticketId);
  // The assignee shows straight away, before the rest of the team has loaded
  const members = team.data ?? (ticket.assignee ? [ticket.assignee] : []);

  return (
    <Panel title="Details">
      <Field label="Status">
        {(id) => (
          <select
            id={id}
            value={ticket.status}
            onChange={(event) => change.mutate({ status: event.target.value as Status })}
          >
            {STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Priority">
        {(id) => (
          <select
            id={id}
            value={ticket.priority}
            onChange={(event) => change.mutate({ priority: event.target.value as Priority })}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Assignee">
        {(id) => (
          <select
            id={id}
            value={ticket.assignee?.id ?? ""}
            onChange={({ target }) =>
              change.mutate({ assignee_id: target.value ? Number(target.value) : null })
            }
          >
            <option value="">Unassigned</option>
            {members.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {change.isError && (
        <p role="alert" className={styles.problem}>
          The change wasn't saved. Check Support is running and try again.
        </p>
      )}
    </Panel>
  );
}
