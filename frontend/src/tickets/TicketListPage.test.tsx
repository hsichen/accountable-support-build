import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Ticket } from "../api";
import { App } from "../App";

const ticket: Ticket = {
  id: 1001,
  subject: "Wi-Fi keeps dropping out",
  contact: { id: 1, name: "Jonas Weber" },
  organization: { id: 1, name: "Kestrel Freight" },
  priority: "High",
  status: "New",
  assignee: null,
  created_at: new Date().toISOString(),
  first_answered_at: null,
  solved_at: null,
  reply_due_at: new Date(Date.now() + 4 * 3_600_000).toISOString(),
  solve_due_at: new Date(Date.now() + 24 * 3_600_000).toISOString(),
  rating: null,
};

const fetchMock = vi.fn<typeof fetch>();
let tickets: Ticket[];
let isDown: boolean;

beforeEach(() => {
  tickets = [ticket];
  isDown = false;
  fetchMock.mockReset().mockImplementation(async (url, options) => {
    const path = String(url);
    if (isDown) return new Response("", { status: 500 });
    if (path === "/api/team") return Response.json([{ id: 7, name: "Rosa Delgado" }]);
    if (path === "/api/organizations") {
      const contacts = [
        {
          id: 1,
          name: "Jonas Weber",
          job_title: "Operations Director",
          email: "jonas@kestrel.example",
        },
      ];
      return Response.json([{ id: 1, name: "Kestrel Freight", industry: "Logistics", contacts }]);
    }
    if (options?.method === "POST") {
      const added = { ...ticket, id: 1002, subject: "Till won't open" };
      tickets = [added, ...tickets];
      return Response.json(added, { status: 201 });
    }
    return Response.json({
      tickets,
      status_counts: { New: tickets.length, Open: 0, "Waiting on customer": 0, Solved: 0 },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
});

function show(address = "/") {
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

/** The parameters of the latest request for the list. */
function lastSearch() {
  const urls = fetchMock.mock.calls.map(([url]) => String(url));
  const last = urls.findLast((url) => url.startsWith("/api/tickets?"));
  return Object.fromEntries(new URLSearchParams(last?.split("?")[1]));
}

test("the landing page lists the tickets", async () => {
  show();
  const row = (await screen.findByText("Wi-Fi keeps dropping out")).closest("tr")!;
  for (const text of [
    "1001",
    "Kestrel Freight",
    "Jonas Weber",
    "New",
    "High",
    "Unassigned",
    "Just now",
  ]) {
    expect(within(row).getByText(text)).toBeInTheDocument();
  }
});

test("a rated ticket shows its score and comment", async () => {
  const rating = { score: 4, comment: "Good service.", created_at: new Date().toISOString() };
  tickets = [{ ...ticket, rating }];
  show();
  expect(await screen.findByRole("img", { name: "4 out of 5" })).toBeInTheDocument();
  expect(screen.getByText("Good service.")).toBeInTheDocument();
});

test("search, filters and sorting are sent to the backend, and can be cleared", async () => {
  const user = show();
  await screen.findByRole("option", { name: "Rosa Delgado" });
  await screen.findByRole("option", { name: "Kestrel Freight" });
  await user.type(screen.getByRole("searchbox"), "wifi");
  await waitFor(() => expect(lastSearch()).toEqual({ search: "wifi" }));

  await user.selectOptions(screen.getByLabelText("Priority"), "High");
  await user.selectOptions(screen.getByLabelText("Customer"), "Kestrel Freight");
  await user.selectOptions(screen.getByLabelText("Assignee"), "Rosa Delgado");
  await user.click(screen.getByRole("button", { name: /^Open/ }));
  await user.click(screen.getByRole("button", { name: "Subject" }));
  const sorting = { sort: "subject", direction: "asc" };
  await waitFor(() =>
    expect(lastSearch()).toEqual({
      search: "wifi",
      status: "Open",
      priority: "High",
      organization_id: "1",
      assignee_id: "7",
      ...sorting,
    }),
  );
  expect(screen.getByRole("columnheader", { name: "Subject" })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );

  await user.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() => expect(lastSearch()).toEqual(sorting));
  expect(screen.getByRole("searchbox")).toHaveValue("");
});

test("the list can be narrowed to breached tickets", async () => {
  const user = show();
  const button = await screen.findByRole("button", { name: "Breached only" });
  await user.click(button);
  await waitFor(() => expect(lastSearch()).toEqual({ breached: "true" }));
  expect(button).toHaveAttribute("aria-pressed", "true");
  await user.click(button);
  await waitFor(() => expect(lastSearch()).toEqual({}));
});

test("filters in the address are applied", async () => {
  show("/?search=wifi&status=New");
  expect(await screen.findByRole("searchbox")).toHaveValue("wifi");
  const statuses = within(screen.getByRole("group", { name: "Status" }));
  expect(statuses.getByRole("button", { name: /^New/ })).toHaveAttribute("aria-pressed", "true");
  expect(lastSearch()).toEqual({ search: "wifi", status: "New" });
});

test("says so when nothing matches", async () => {
  tickets = [];
  show();
  expect(await screen.findByRole("heading", { name: "No tickets found" })).toBeInTheDocument();
});

test("says so when the backend can't be reached, and tries again", async () => {
  isDown = true;
  const user = show();
  expect(
    await screen.findByRole("heading", { name: "Tickets couldn't be loaded" }),
  ).toBeInTheDocument();
  isDown = false;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Wi-Fi keeps dropping out")).toBeInTheDocument();
});

test("adding a ticket returns to the full list with the new one in it", async () => {
  const user = show("/?status=Solved");
  await user.click(screen.getByRole("button", { name: "New ticket" }));
  const dialog = within(screen.getByRole("dialog", { name: "New ticket" }));
  await user.selectOptions(
    await dialog.findByLabelText("Customer"),
    "Jonas Weber, Kestrel Freight",
  );
  await user.type(dialog.getByLabelText("Subject"), "   ");
  await user.type(dialog.getByLabelText("Customer's message"), "It has been stuck since lunch.");
  await user.click(dialog.getByRole("button", { name: "Add ticket" }));
  expect(dialog.getByRole("alert")).toHaveTextContent("Add a subject.");

  await user.type(dialog.getByLabelText("Subject"), "Till won't open");
  await user.selectOptions(dialog.getByLabelText("Assignee"), "Rosa Delgado");
  await user.click(dialog.getByRole("button", { name: "Add ticket" }));

  // The filtered list refreshes first, so wait for the full one
  await waitFor(() => expect(lastSearch()).toEqual({}));
  expect(await screen.findByText("Till won't open")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Ticket 1002 added for Kestrel Freight");
  const sent = fetchMock.mock.calls.find(([, options]) => options?.method === "POST")![1]!.body;
  expect(JSON.parse(String(sent))).toEqual({
    subject: "Till won't open",
    message: "It has been stuck since lunch.",
    contact_id: 1,
    priority: "Normal",
    assignee_id: 7,
  });
});

test("an unknown address links back to the list", async () => {
  show("/nowhere");
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
});
