import { Plus } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import type { Ticket } from "../api";
import { Button } from "../components/Button";
import { Message } from "../components/Message";
import { nextSorting, readSorting, withChanges } from "./filters";
import { NewTicketDialog } from "./NewTicketDialog";
import { useTickets } from "./queries";
import { TicketFilters } from "./TicketFilters";
import { TicketLink } from "./TicketLink";
import styles from "./TicketListPage.module.css";
import { TicketTable } from "./TicketTable";

export function TicketListPage() {
  const [params, setParams] = useSearchParams();
  const [isAdding, setIsAdding] = useState(false);
  const [added, setAdded] = useState<Ticket | null>(null);
  const { data, isError, refetch } = useTickets(params);
  const sorting = readSorting(params);

  function showAdded(ticket: Ticket) {
    setIsAdding(false);
    setAdded(ticket);
    // Go back to the full list, newest first, so the new ticket is at the top
    setParams({});
  }

  return (
    <>
      <div className={styles.heading}>
        <h1>Tickets</h1>
        <p role="status" className={styles.added}>
          {added && (
            <>
              <TicketLink id={added.id}>
                Ticket <span className="mono">{added.id}</span>
              </TicketLink>{" "}
              added for {added.organization.name}
            </>
          )}
        </p>
        <Button variant="primary" onClick={() => setIsAdding(true)}>
          <Plus size={18} aria-hidden />
          New ticket
        </Button>
      </div>

      <TicketFilters
        params={params}
        statusCounts={data?.status_counts}
        onChange={(changes) =>
          setParams((current) => withChanges(current, changes), { replace: true })
        }
      />

      {isError ? (
        <Message title="Tickets couldn't be loaded">
          <p>Check that Support is still running, then try again.</p>
          <Button onClick={() => refetch()}>Try again</Button>
        </Message>
      ) : data?.tickets.length === 0 ? (
        <Message title="No tickets found">
          <p>Try a different search, or clear the filters.</p>
        </Message>
      ) : (
        data && (
          <TicketTable
            tickets={data.tickets}
            sorting={sorting}
            onSort={(column) =>
              setParams((current) => withChanges(current, { ...nextSorting(sorting, column) }), {
                replace: true,
              })
            }
          />
        )
      )}

      {isAdding && <NewTicketDialog onClose={() => setIsAdding(false)} onAdded={showAdded} />}
    </>
  );
}
