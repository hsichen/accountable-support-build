import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router";
import type { TicketDetail } from "../api";
import { LinkedArticles } from "../articles/LinkedArticles";
import { PriorityLabel, StatusBadge } from "../components/Badges";
import { Button } from "../components/Button";
import { Message } from "../components/Message";
import { Panel } from "../components/Panel";
import { Targets } from "../components/Targets";
import { dateAndTime } from "../dates";
import { SatisfactionPanel } from "../satisfaction/SatisfactionPanel";
import { Composer } from "./Composer";
import { Conversation } from "./Conversation";
import { useTicket } from "./queries";
import { TicketControls } from "./TicketControls";
import styles from "./TicketPage.module.css";

export function TicketPage() {
  const { ticketId = "" } = useParams();
  const { state } = useLocation();
  const { data, isError, refetch } = useTicket(ticketId);

  // The list may have been scrolled down when the ticket was clicked
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [ticketId]);

  return (
    <>
      <Link to={{ pathname: "/", search: state?.listSearch }} className={styles.back}>
        <ArrowLeft size={16} aria-hidden />
        Back to tickets
      </Link>
      {data ? (
        // The key starts a new draft when the address changes to another ticket
        <Detail key={ticketId} ticketId={ticketId} detail={data} />
      ) : data === null ? (
        <Message title="Ticket not found">
          <p>There's no ticket with this number.</p>
        </Message>
      ) : (
        isError && (
          <Message title="The ticket couldn't be loaded">
            <p>Check that Support is still running, then try again.</p>
            <Button onClick={() => refetch()}>Try again</Button>
          </Message>
        )
      )}
    </>
  );
}

function Detail({ ticketId, detail }: { ticketId: string; detail: TicketDetail }) {
  const { ticket, contact, entries } = detail;
  return (
    <>
      <div className={styles.heading}>
        <h1>{ticket.subject}</h1>
        <p className={styles.summary}>
          <span className="mono">{ticket.id}</span>
          <StatusBadge status={ticket.status} />
          <PriorityLabel priority={ticket.priority} />
        </p>
      </div>
      <div className={styles.columns}>
        <div className={styles.main}>
          <Conversation entries={entries} customer={ticket.contact.name} />
          <Composer ticketId={ticketId} assignee={ticket.assignee} />
        </div>
        <aside className={styles.side} aria-label="About this ticket">
          <TicketControls ticketId={ticketId} ticket={ticket} />
          <Panel title="Targets">
            <Targets ticket={ticket} showDue />
          </Panel>
          <SatisfactionPanel ticket={ticket} />
          <Panel title="Customer">
            <div>
              <p className={styles.name}>{contact.name}</p>
              <p className={styles.secondary}>{contact.job_title}</p>
              <p className={styles.secondary}>{ticket.organization.name}</p>
              <a href={`mailto:${contact.email}`} className={styles.email}>
                {contact.email}
              </a>
            </div>
          </Panel>
          <LinkedArticles ticketId={ticket.id} />
          <Panel title="Dates">
            <dl className={styles.dates}>
              <DateRow label="Created" at={ticket.created_at} />
              <DateRow label="First answered" at={ticket.first_answered_at} />
              <DateRow label="Solved" at={ticket.solved_at} />
            </dl>
          </Panel>
        </aside>
      </div>
    </>
  );
}

function DateRow({ label, at }: { label: string; at: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{at ? <time dateTime={at}>{dateAndTime(at)}</time> : "Not yet"}</dd>
    </div>
  );
}
