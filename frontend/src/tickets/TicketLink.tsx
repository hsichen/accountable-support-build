import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

interface TicketLinkProps {
  id: number;
  className?: string;
  children: ReactNode;
}

/** Opens a ticket, and remembers the list's filters for the ticket page's link back. */
export function TicketLink({ id, className, children }: TicketLinkProps) {
  const { pathname, search } = useLocation();
  return (
    <Link
      to={`/tickets/${id}`}
      state={{ listSearch: pathname === "/" ? search : "" }}
      className={className}
    >
      {children}
    </Link>
  );
}
