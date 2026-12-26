import type { ReactNode } from "react";
import type { Ticket } from "../api";
import { PriorityLabel, StatusBadge } from "../components/Badges";
import { Stars } from "../components/Stars";
import { Targets } from "../components/Targets";
import { TimeAgo } from "../components/TimeAgo";
import type { SortColumn } from "./filters";
import { TicketLink } from "./TicketLink";
import styles from "./TicketTable.module.css";

export interface TicketColumn {
  label: string;
  /** The API's name for the column, when the list can be sorted by it. */
  sort?: SortColumn;
  render: (ticket: Ticket) => ReactNode;
}

/** The ticket list's columns, left to right. */
export const COLUMNS: TicketColumn[] = [
  {
    label: "Number",
    sort: "number",
    render: (ticket) => <span className="mono">{ticket.id}</span>,
  },
  {
    label: "Subject",
    sort: "subject",
    render: (ticket) => (
      <TicketLink id={ticket.id} className={styles.subject}>
        {ticket.subject}
      </TicketLink>
    ),
  },
  {
    label: "Customer",
    sort: "customer",
    render: (ticket) => (
      <>
        <div>{ticket.organization.name}</div>
        <div className={styles.secondary}>{ticket.contact.name}</div>
      </>
    ),
  },
  {
    label: "Status",
    sort: "status",
    render: (ticket) => (
      <div className={styles.status}>
        <StatusBadge status={ticket.status} />
      </div>
    ),
  },
  {
    label: "Priority",
    sort: "priority",
    render: (ticket) => <PriorityLabel priority={ticket.priority} />,
  },
  { label: "Targets", sort: "due", render: (ticket) => <Targets ticket={ticket} /> },
  {
    label: "Assignee",
    sort: "assignee",
    render: (ticket) =>
      ticket.assignee?.name ?? <span className={styles.secondary}>Unassigned</span>,
  },
  {
    label: "Created",
    sort: "created",
    render: (ticket) => <TimeAgo at={ticket.created_at} />,
  },
  {
    label: "Rating",
    sort: "rating",
    render: ({ rating }) =>
      rating && (
        <div className={styles.rating}>
          <Stars score={rating.score} />
          {rating.comment && <div className={styles.comment}>{rating.comment}</div>}
        </div>
      ),
  },
];
