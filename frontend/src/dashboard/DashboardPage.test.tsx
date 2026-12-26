import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import type { Dashboard } from "./queries";

const full: Dashboard = {
  summary: {
    unsolved: 42,
    unassigned: 1,
    tickets: 152,
    breached: 34,
    median_reply_hours: 3.5,
    answered: 137,
    average_score: 4.14,
    ratings: 95,
  },
  weeks: [
    {
      start: "2026-12-14",
      created: 15,
      solved: 10,
      reply_breaches: 2,
      solve_breaches: 4,
      average_score: null,
      ratings: 0,
    },
    {
      start: "2026-12-21",
      created: 40,
      solved: 5,
      reply_breaches: 6,
      solve_breaches: 7,
      average_score: 4.333,
      ratings: 3,
    },
  ],
  priorities: [
    {
      priority: "Urgent",
      reply_target_hours: 1,
      median_reply_hours: 0.6,
      answered: 20,
      solve_target_hours: 4,
      median_solve_hours: null,
      solved: 0,
    },
  ],
};

let isDown: boolean;
let dashboard: Dashboard;

beforeEach(() => {
  isDown = false;
  dashboard = full;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => (isDown ? new Response("", { status: 500 }) : Response.json(dashboard))),
  );
  // jsdom has no layout, so the charts have no size and only their tables can be checked here
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

/** Switch a chart to its table, and read the table's rows. */
async function readTable(user: ReturnType<typeof userEvent.setup>, title: string) {
  const card = within(await screen.findByRole("region", { name: title }));
  await user.click(card.getByRole("button", { name: "Show table" }));
  const rows = within(card.getByRole("table", { name: title })).getAllByRole("row");
  return rows.map((row) => [...row.children].map((cell) => cell.textContent));
}

test("the figures sum up how support is going", async () => {
  show();
  for (const [label, value, detail] of [
    ["Unsolved now", "42", "1 not assigned yet"],
    ["Median time to first reply", "3.5 hours", "137 tickets answered"],
    ["Tickets past a target", "34", "of 152 tickets created"],
    ["Average rating", "4.1", "out of 5, from 95 ratings"],
  ] as const) {
    const figure = within((await screen.findByText(label)).parentElement!);
    expect(figure.getByText(value)).toBeInTheDocument();
    expect(figure.getByText(detail)).toBeInTheDocument();
  }
  expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Tickets" })).not.toHaveAttribute("aria-current");
});

test("every chart can be shown as a table", async () => {
  const user = show();
  expect(await readTable(user, "Ticket volume")).toEqual([
    ["Week of", "Created", "Solved"],
    ["14 Dec", "15", "10"],
    ["21 Dec", "40", "5"],
  ]);
  expect(await readTable(user, "Satisfaction")).toEqual([
    ["Week of", "Average rating", "Ratings"],
    ["14 Dec", "No ratings", "0"],
    ["21 Dec", "4.3", "3"],
  ]);
  expect(await readTable(user, "SLA breaches")).toEqual([
    ["Week of", "Solving", "First reply"],
    ["14 Dec", "4", "2"],
    ["21 Dec", "7", "6"],
  ]);
  expect(await readTable(user, "Time to reply and to solve")).toEqual([
    ["Priority", "First reply", "Target", "Solved", "Target to solve"],
    ["Urgent", "36 min", "1 hour", "None yet", "4 hours"],
  ]);

  const [button] = screen.getAllByRole("button", { name: "Show chart" });
  await user.click(button!);
  expect(screen.queryByRole("table", { name: "Ticket volume" })).not.toBeInTheDocument();
});

test("says so when there's nothing to measure yet", async () => {
  dashboard = {
    ...full,
    summary: { ...full.summary, median_reply_hours: null, average_score: null, ratings: 0 },
    weeks: full.weeks.map((week) => ({ ...week, average_score: null, ratings: 0 })),
  };
  show();
  expect(await screen.findByText("No ratings yet.")).toBeInTheDocument();
  expect(screen.getAllByText("None yet")).toHaveLength(2);
});

test("says so when the backend can't be reached, and tries again", async () => {
  isDown = true;
  const user = show();
  expect(
    await screen.findByRole("heading", { name: "The dashboard couldn't be loaded" }),
  ).toBeInTheDocument();
  isDown = false;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Ticket volume" })).toBeInTheDocument();
});
