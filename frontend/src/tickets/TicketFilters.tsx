import { AlarmClockOff } from "lucide-react";
import { PRIORITIES, STATUSES, type Status } from "../api";
import { Button } from "../components/Button";
import { SearchBox } from "../components/SearchBox";
import { useOrganizations, useTeam } from "../queries";
import { FILTERS, type Filter } from "./filters";
import styles from "./TicketFilters.module.css";

interface TicketFiltersProps {
  params: URLSearchParams;
  statusCounts?: Record<Status, number>;
  onChange: (changes: Partial<Record<Filter, string>>) => void;
}

export function TicketFilters({ params, statusCounts, onChange }: TicketFiltersProps) {
  const team = useTeam();
  const organizations = useOrganizations();
  const value = (filter: Filter) => params.get(filter) ?? "";
  const isFiltered = FILTERS.some((filter) => params.has(filter));
  const total = statusCounts && Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

  const statusButton = (label: string, status: string, count: number | undefined) => (
    <button
      key={label}
      type="button"
      aria-pressed={value("status") === status}
      onClick={() => onChange({ status })}
    >
      {label} <span className="mono">{count}</span>
    </button>
  );

  return (
    <div className={styles.filters}>
      <div className={styles.top}>
        <div className={styles.statuses} role="group" aria-label="Status">
          {statusButton("All", "", total)}
          {STATUSES.map((status) => statusButton(status, status, statusCounts?.[status]))}
        </div>
        <button
          type="button"
          className={styles.breached}
          aria-pressed={params.has("breached")}
          onClick={() => onChange({ breached: params.has("breached") ? "" : "true" })}
        >
          <AlarmClockOff size={16} aria-hidden />
          Breached only
        </button>
      </div>
      <div className={styles.row}>
        <SearchBox
          label="Search tickets"
          placeholder="Search subjects and customers"
          value={value("search")}
          onSearch={(search) => onChange({ search })}
        />
        <select
          aria-label="Priority"
          value={value("priority")}
          onChange={(event) => onChange({ priority: event.target.value })}
        >
          <option value="">Any priority</option>
          {PRIORITIES.toReversed().map((priority) => (
            <option key={priority}>{priority}</option>
          ))}
        </select>
        <select
          aria-label="Customer"
          value={value("organization_id")}
          onChange={(event) => onChange({ organization_id: event.target.value })}
        >
          <option value="">Any customer</option>
          {organizations.data?.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Assignee"
          value={value("assignee_id")}
          onChange={(event) => onChange({ assignee_id: event.target.value })}
        >
          <option value="">Any assignee</option>
          <option value="none">Unassigned</option>
          {team.data?.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <Button
          disabled={!isFiltered}
          onClick={() => onChange(Object.fromEntries(FILTERS.map((filter) => [filter, ""])))}
        >
          Clear filters
        </Button>
      </div>
    </div>
  );
}
