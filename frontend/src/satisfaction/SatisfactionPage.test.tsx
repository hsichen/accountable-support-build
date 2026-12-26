import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Satisfaction } from "../api";
import { App } from "../App";

const fetchMock = vi.fn<typeof fetch>();
let page: Satisfaction;
let failWith: number | null;

beforeEach(() => {
  page = {
    ticket_id: 1001,
    subject: "Wi-Fi keeps dropping out",
    contact_name: "Jonas Weber",
    is_solved: true,
    rating: null,
  };
  failWith = null;
  fetchMock.mockReset().mockImplementation(async (_url, options) => {
    if (failWith) return new Response("", { status: failWith });
    if (options?.method === "PUT") {
      const sent = JSON.parse(String(options.body));
      page = { ...page, rating: { ...sent, created_at: new Date().toISOString() } };
    }
    return Response.json(page);
  });
  vi.stubGlobal("fetch", fetchMock);
});

function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/satisfaction/1001"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

test("a customer rates the answer, then changes the rating", async () => {
  const user = show();
  await user.click(await screen.findByRole("radio", { name: "2 out of 5, Poor" }));
  await user.type(screen.getByLabelText("Comment (optional)"), "A bit slow.");
  await user.click(screen.getByRole("button", { name: "Send rating" }));

  expect(await screen.findByRole("img", { name: "2 out of 5" })).toBeInTheDocument();
  expect(screen.getByText("A bit slow.")).toBeInTheDocument();
  const [url, options] = fetchMock.mock.calls.find(([, o]) => o?.method === "PUT")!;
  expect(url).toBe("/api/satisfaction/1001");
  expect(JSON.parse(String(options!.body))).toEqual({ score: 2, comment: "A bit slow." });

  await user.click(screen.getByRole("button", { name: "Change your rating" }));
  expect(screen.getByRole("radio", { name: "2 out of 5, Poor" })).toBeChecked();
  expect(screen.getByLabelText("Comment (optional)")).toHaveValue("A bit slow.");
  await user.click(screen.getByRole("radio", { name: "5 out of 5, Excellent" }));
  await user.click(screen.getByRole("button", { name: "Send rating" }));
  expect(await screen.findByRole("img", { name: "5 out of 5" })).toBeInTheDocument();
});

test("the customer doesn't see the team's navigation", async () => {
  show();
  await screen.findByRole("heading", { name: "How did we do?" });
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});

test("a ticket that isn't solved can't be rated yet", async () => {
  page.is_solved = false;
  show();
  expect(
    await screen.findByRole("heading", { name: "We're still working on this" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
});

test("says so when there's no such ticket", async () => {
  failWith = 404;
  show();
  expect(await screen.findByRole("heading", { name: "Ticket not found" })).toBeInTheDocument();
});

test("says so when the rating wasn't sent, and keeps what was written", async () => {
  const user = show();
  await user.click(await screen.findByRole("radio", { name: "4 out of 5, Good" }));
  await user.type(screen.getByLabelText("Comment (optional)"), "Thanks.");
  failWith = 500;
  await user.click(screen.getByRole("button", { name: "Send rating" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Your rating wasn't sent");
  expect(screen.getByLabelText("Comment (optional)")).toHaveValue("Thanks.");
});
