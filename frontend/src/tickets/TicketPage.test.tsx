import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Entry, TicketDetail } from "../api";
import { App } from "../App";

const at = new Date().toISOString();
const rosa = { id: 7, name: "Rosa Delgado" };
const change = { kind: "change", author: rosa, created_at: at } as const;

const entries: Entry[] = [
  { id: 1, kind: "customer", author: null, body: "The Wi-Fi drops.", created_at: at },
  { ...change, id: 2, field: "assignee", old_value: null, new_value: "Rosa Delgado" },
  { ...change, id: 3, field: "status", old_value: "New", new_value: "Open" },
  { id: 4, kind: "reply", author: rosa, body: "Which room?", created_at: at },
  { id: 5, kind: "note", author: rosa, body: "Old router.", created_at: at },
  { ...change, id: 6, field: "assignee", old_value: "Rosa Delgado", new_value: "Theo Brandt" },
  { ...change, id: 7, field: "assignee", old_value: "Theo Brandt", new_value: null },
  { id: 8, kind: "reply", author: null, body: "Any news?", created_at: at },
];

const fetchMock = vi.fn<typeof fetch>();
let detail: TicketDetail;
let failure: number | null;

beforeEach(() => {
  failure = null;
  detail = {
    ticket: {
      id: 1001,
      subject: "Wi-Fi keeps dropping out",
      contact: { id: 1, name: "Jonas Weber" },
      organization: { id: 1, name: "Kestrel Freight" },
      priority: "High",
      status: "Open",
      assignee: null,
      created_at: at,
      first_answered_at: null,
      solved_at: null,
      reply_due_at: "2020-06-01T12:00:00Z",
      solve_due_at: new Date(Date.now() + 90.5 * 60_000).toISOString(),
      rating: null,
    },
    contact: {
      id: 1,
      name: "Jonas Weber",
      job_title: "Operations Director",
      email: "jonas@kestrel.example",
    },
    entries,
  };
  fetchMock.mockReset().mockImplementation(async (url, options) => {
    const path = String(url);
    if (path === "/api/team") return Response.json([rosa]);
    if (path === "/api/organizations") return Response.json([]);
    if (path.startsWith("/api/tickets?")) {
      return Response.json({
        tickets: [detail.ticket],
        status_counts: { New: 0, Open: 1, "Waiting on customer": 0, Solved: 0 },
      });
    }
    if (path.endsWith("/articles")) return Response.json([]);
    if (failure) return new Response("", { status: failure });
    if (options?.method === "POST") {
      const added = JSON.parse(String(options.body));
      const entry = { ...added, id: 9, author: null, created_at: at };
      detail = { ...detail, entries: [...detail.entries, entry] };
    }
    if (options?.method === "PATCH") {
      const { assignee_id, ...changes } = JSON.parse(String(options.body));
      const assignee = assignee_id ? rosa : null;
      detail = { ...detail, ticket: { ...detail.ticket, ...changes, assignee } };
    }
    return Response.json(detail);
  });
  vi.stubGlobal("fetch", fetchMock);
});

function show(address = "/tickets/1001") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

function sent(method: string) {
  return fetchMock.mock.calls
    .filter(([, options]) => options?.method === method)
    .map(([url, options]) => [url, JSON.parse(String(options?.body))]);
}

test("shows the conversation in order, with notes and changes told apart", async () => {
  show();
  expect(await screen.findByRole("heading", { name: "Wi-Fi keeps dropping out" })).toBeVisible();
  const items = within(screen.getByRole("list", { name: "Conversation" })).getAllByRole("listitem");
  const expected = [
    ["Jonas Weber", "Customer", "The Wi-Fi drops."],
    ["Assigned to Rosa Delgado"],
    ["Status changed from New to Open"],
    ["Rosa Delgado", "Reply", "Which room?"],
    ["Rosa Delgado", "Internal note", "Old router."],
    ["Reassigned from Rosa Delgado to Theo Brandt"],
    ["Unassigned from Theo Brandt"],
    ["Support team", "Reply", "Any news?"],
  ];
  expect(items).toHaveLength(expected.length);
  expected.forEach((texts, index) => {
    for (const text of texts) expect(items[index]).toHaveTextContent(text);
  });
  const targets = within(screen.getByRole("region", { name: "Targets" }));
  expect(targets.getByText(/^Due 1 Jun 2020/)).toBeVisible();
  expect(targets.getByText(/^Breached by/)).toBeVisible();
  expect(targets.getByText("1h 30m left")).toBeVisible();
  expect(screen.getByText("Operations Director")).toBeVisible();
  expect(screen.getByRole("link", { name: "jonas@kestrel.example" })).toBeVisible();
});

test.each([
  ["Reply", "Add reply", "reply"],
  ["Internal note", "Add note", "note"],
  ["Customer's answer", "Add answer", "customer"],
])("adds to the conversation: %s", async (choice, button, kind) => {
  const user = show();
  await user.click(await screen.findByRole("button", { name: choice }));
  expect(screen.getByRole("button", { name: button })).toBeDisabled();
  await user.type(screen.getByRole("textbox", { name: choice }), "  It works now. ");
  await user.click(screen.getByRole("button", { name: button }));

  expect(await screen.findByText("It works now.")).toBeVisible();
  expect(screen.getByRole("textbox", { name: choice })).toHaveValue("");
  expect(sent("POST")).toEqual([
    ["/api/tickets/1001/entries", { kind, body: "It works now." }],
  ]);
});

test("a solved ticket shows the satisfaction link, then the rating", async () => {
  detail.ticket.status = "Solved";
  show();
  const panel = within(await screen.findByRole("region", { name: "Customer satisfaction" }));
  expect(panel.getByText("Not rated yet.")).toBeVisible();
  expect(panel.getByRole("link")).toHaveAttribute(
    "href",
    `${window.location.origin}/satisfaction/1001`,
  );

  const rating = { score: 4, comment: "Good service.", created_at: at };
  detail = { ...detail, ticket: { ...detail.ticket, rating } };
  window.dispatchEvent(new Event("visibilitychange"));
  expect(await panel.findByRole("img", { name: "4 out of 5" })).toBeVisible();
  expect(panel.getByText("Good service.")).toBeVisible();
});

test("a ticket that isn't solved has no satisfaction link, but keeps an earlier rating", async () => {
  show();
  await screen.findByText("The Wi-Fi drops.");
  expect(screen.queryByRole("region", { name: "Customer satisfaction" })).not.toBeInTheDocument();
  cleanup();

  detail.ticket.rating = { score: 2, comment: null, created_at: at };
  show();
  const panel = within(await screen.findByRole("region", { name: "Customer satisfaction" }));
  expect(panel.getByRole("img", { name: "2 out of 5" })).toBeVisible();
  expect(panel.queryByRole("link")).not.toBeInTheDocument();
});

test("says who a reply is written as", async () => {
  const user = show();
  expect(await screen.findByText(/^Nobody is assigned/)).toBeVisible();
  await screen.findByRole("option", { name: "Rosa Delgado" });
  await user.selectOptions(screen.getByLabelText("Assignee"), "Rosa Delgado");
  expect(await screen.findByText("Written as Rosa Delgado")).toBeVisible();
});

test("changes the status, priority and assignee", async () => {
  const user = show();
  await screen.findByRole("option", { name: "Rosa Delgado" });
  await user.selectOptions(screen.getByLabelText("Status"), "Solved");
  await waitFor(() => expect(screen.getByLabelText("Status")).toHaveValue("Solved"));
  await user.selectOptions(screen.getByLabelText("Priority"), "Urgent");
  await user.selectOptions(screen.getByLabelText("Assignee"), "Rosa Delgado");
  await waitFor(() => expect(screen.getByLabelText("Assignee")).toHaveValue("7"));
  await user.selectOptions(screen.getByLabelText("Assignee"), "Unassigned");
  await waitFor(() => expect(sent("PATCH")).toHaveLength(4));
  expect(sent("PATCH").map(([, body]) => body)).toEqual([
    { status: "Solved" },
    { priority: "Urgent" },
    { assignee_id: 7 },
    { assignee_id: null },
  ]);
});

test("keeps what was written, and the old status, when saving fails", async () => {
  const user = show();
  await user.type(await screen.findByRole("textbox", { name: "Reply" }), "Try again now.");
  failure = 500;
  await user.click(screen.getByRole("button", { name: "Add reply" }));
  expect(await screen.findByText(/^This wasn't added/)).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Reply" })).toHaveValue("Try again now.");

  await user.selectOptions(screen.getByLabelText("Status"), "Solved");
  expect(await screen.findByText(/^The change wasn't saved/)).toBeVisible();
  expect(screen.getByLabelText("Status")).toHaveValue("Open");
});

test.each([404, 422])("says so when there's no such ticket (%s)", async (status) => {
  failure = status;
  show("/tickets/nope");
  expect(await screen.findByRole("heading", { name: "Ticket not found" })).toBeVisible();
});

test("says so when the ticket can't be loaded, and tries again", async () => {
  failure = 500;
  const user = show();
  await screen.findByRole("heading", { name: "The ticket couldn't be loaded" });
  failure = null;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("The Wi-Fi drops.")).toBeVisible();
});

test("opens from the list, and goes back to the same filters", async () => {
  const user = show("/?status=Open");
  await user.click(await screen.findByRole("link", { name: "Wi-Fi keeps dropping out" }));
  await user.click(await screen.findByRole("link", { name: "Back to tickets" }));
  expect(await screen.findByRole("button", { name: /^Open/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
