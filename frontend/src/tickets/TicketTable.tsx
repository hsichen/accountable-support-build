import { ArrowDown, ArrowUp } from "lucide-react";
import type { Ticket } from "../api";
import { COLUMNS } from "./columns";
import type { SortColumn, Sorting } from "./filters";
import styles from "./TicketTable.module.css";

interface TicketTableProps {
  tickets: Ticket[];
  sorting: Sorting;
  onSort: (column: SortColumn) => void;
}

export function TicketTable({ tickets, sorting, onSort }: TicketTableProps) {
  const Arrow = sorting.direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <div className={styles.panel}>
      <table className={styles.table}>
        <thead>
          <tr>
            {COLUMNS.map(({ label, sort }) => {
              const isSorted = sort === sorting.sort;
              const order = sorting.direction === "asc" ? "ascending" : "descending";
              return (
                <th key={label} scope="col" aria-sort={isSorted ? order : undefined}>
                  {sort ? (
                    <button type="button" onClick={() => onSort(sort)}>
                      {label}
                      <Arrow
                        size={14}
                        aria-hidden
                        className={isSorted ? undefined : styles.unsorted}
                      />
                    </button>
                  ) : (
                    label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              {COLUMNS.map(({ label, render }) => (
                <td key={label}>{render(ticket)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
