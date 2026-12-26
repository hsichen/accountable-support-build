/** The ticket list's search, filters and sorting, which are kept in the page's address. */

export type SortColumn =
  | "number"
  | "subject"
  | "customer"
  | "status"
  | "priority"
  | "due"
  | "assignee"
  | "created"
  | "rating";

export const FILTERS = [
  "search",
  "status",
  "priority",
  "organization_id",
  "assignee_id",
  "breached",
] as const;
export type Filter = (typeof FILTERS)[number];

export interface Sorting {
  sort: SortColumn;
  direction: "asc" | "desc";
}

export const DEFAULT_SORTING: Sorting = { sort: "created", direction: "desc" };

/** The first click on these shows the newest or the most pressing tickets at the top. */
const DESCENDING_FIRST: SortColumn[] = ["number", "priority", "created"];

export function readSorting(params: URLSearchParams): Sorting {
  const sort = params.get("sort") as SortColumn | null;
  if (!sort) return DEFAULT_SORTING;
  return { sort, direction: params.get("direction") === "asc" ? "asc" : "desc" };
}

export function nextSorting(current: Sorting, clicked: SortColumn): Sorting {
  if (current.sort === clicked) {
    return { sort: clicked, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { sort: clicked, direction: DESCENDING_FIRST.includes(clicked) ? "desc" : "asc" };
}

/** Copy the address's parameters with some changed. An empty value removes one. */
export function withChanges(
  params: URLSearchParams,
  changes: Partial<Record<Filter | keyof Sorting, string>>,
): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [name, value] of Object.entries(changes)) {
    if (value) next.set(name, value);
    else next.delete(name);
  }
  return next;
}
