import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Article, ArticleSummary } from "../api";
import { App } from "../App";
import { LinkedArticles } from "./LinkedArticles";

const now = new Date().toISOString();
const article: Article = {
  id: 1,
  title: "Set up guest Wi-Fi",
  category: "Networks",
  body: "Keep guests apart.\n\n1. Open the settings.\n2. Turn it on.",
  created_at: now,
  updated_at: now,
  tickets: [
    {
      id: 1001,
      subject: "Wi-Fi for visitors",
      contact: { id: 1, name: "Jonas Weber" },
      organization: { id: 1, name: "Kestrel Freight" },
      priority: "High",
      status: "Solved",
      assignee: null,
      created_at: now,
      first_answered_at: now,
      solved_at: now,
      reply_due_at: now,
      solve_due_at: now,
      rating: null,
    },
  ],
};

const summarize = ({ id, title, category }: Article): ArticleSummary => ({
  id,
  title,
  category,
  summary: "Keep guests apart.",
  updated_at: now,
  ticket_count: 1,
});

const fetchMock = vi.fn<typeof fetch>();
let saved: Article[];
let linked: number[];

beforeEach(() => {
  saved = [article, { ...article, id: 2, title: "Stop double bookings", category: "Bookings" }];
  linked = [];
  fetchMock.mockReset().mockImplementation(async (url, options) => {
    const path = String(url).split("?")[0]!;
    const method = options?.method ?? "GET";
    const id = Number(path.split("/").at(-1));
    if (path.startsWith("/api/tickets/")) {
      if (method === "PUT") linked.push(id);
      if (method === "DELETE") linked = linked.filter((other) => other !== id);
      return Response.json(saved.filter((a) => linked.includes(a.id)).map(summarize));
    }
    if (method !== "GET") {
      const changed = {
        ...article,
        id: method === "POST" ? 3 : id,
        ...JSON.parse(String(options!.body)),
      };
      saved = [...saved.filter((a) => a.id !== changed.id), changed];
      return Response.json(changed);
    }
    if (path === "/api/articles") {
      return Response.json({
        articles: saved.map(summarize),
        categories: [
          { name: "Bookings", count: 1 },
          { name: "Networks", count: 1 },
        ],
      });
    }
    const found = saved.find((a) => a.id === id);
    return found ? Response.json(found) : new Response("", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
});

function show(address: string, page: ReactNode = <App />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

function lastSearch() {
  const urls = fetchMock.mock.calls.map(([url]) => String(url));
  const last = urls.findLast((url) => url.startsWith("/api/articles?"));
  return Object.fromEntries(new URLSearchParams(last?.split("?")[1]));
}

function lastSaved() {
  const call = fetchMock.mock.calls.findLast(([, options]) => options?.body);
  return { method: call?.[1]?.method, content: JSON.parse(String(call?.[1]?.body)) };
}

test("the knowledge base lists articles, with a search and categories", async () => {
  const user = show("/articles");
  expect(await screen.findByRole("link", { name: "Set up guest Wi-Fi" })).toBeInTheDocument();
  await user.type(screen.getByRole("searchbox"), "guest");
  await waitFor(() => expect(lastSearch()).toEqual({ search: "guest" }));
  await user.click(screen.getByRole("button", { name: /^Networks/ }));
  await waitFor(() => expect(lastSearch()).toEqual({ search: "guest", category: "Networks" }));
  await user.click(screen.getByRole("button", { name: /^All/ }));
  await waitFor(() => expect(lastSearch()).toEqual({ search: "guest" }));
});

test("says so when no articles match", async () => {
  saved = [];
  show("/articles?search=unicorn");
  expect(await screen.findByRole("heading", { name: "No articles found" })).toBeInTheDocument();
});

test("an article shows its text and its tickets", async () => {
  show("/articles/1");
  expect(await screen.findByRole("heading", { name: "Set up guest Wi-Fi" })).toBeInTheDocument();
  expect(screen.getByText("Keep guests apart.")).toBeInTheDocument();
  expect(screen.getByText("Turn it on.").closest("ol")).toBeInTheDocument();
  expect(screen.getByText("just now")).toBeInTheDocument();
  const tickets = within(screen.getByRole("region", { name: /Linked tickets/ }));
  expect(tickets.getByRole("link", { name: "Wi-Fi for visitors" })).toHaveAttribute(
    "href",
    "/tickets/1001",
  );
  for (const text of ["1001", "Solved"]) {
    expect(tickets.getByText(text)).toBeInTheDocument();
  }
});

test("an older article shows the date it was updated", async () => {
  saved = [{ ...article, updated_at: "2020-11-22T12:00:00Z" }];
  show("/articles/1");
  expect(await screen.findByText("22 Nov 2020")).toBeInTheDocument();
});

test("an article that doesn't exist says so", async () => {
  show("/articles/99");
  expect(await screen.findByRole("heading", { name: "Article not found" })).toBeInTheDocument();
});

test("writing an article opens it", async () => {
  const user = show("/articles/new");
  await user.type(screen.getByLabelText("Title"), "  Change a printer roll ");
  await user.type(screen.getByLabelText("Category"), "Printers");
  await user.type(screen.getByLabelText("Text"), "   ");
  await user.click(screen.getByRole("button", { name: "Add article" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Add the article's text.");

  await user.type(screen.getByLabelText("Text"), "Open the lid.");
  await user.click(screen.getByRole("button", { name: "Add article" }));
  expect(await screen.findByRole("heading", { name: "Change a printer roll" })).toBeInTheDocument();
  expect(lastSaved()).toEqual({
    method: "POST",
    content: { title: "Change a printer roll", category: "Printers", body: "Open the lid." },
  });
});

test("editing starts from the saved article", async () => {
  const user = show("/articles/1/edit");
  const title = await screen.findByLabelText("Title");
  expect(screen.getByLabelText("Text")).toHaveValue(article.body);
  await user.clear(title);
  await user.type(title, "Guest Wi-Fi");
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("heading", { name: "Guest Wi-Fi" })).toBeInTheDocument();
  expect(lastSaved()).toEqual({
    method: "PUT",
    content: { title: "Guest Wi-Fi", category: "Networks", body: article.body },
  });
});

test("a ticket's articles can be searched, linked and unlinked", async () => {
  const user = show("/", <LinkedArticles ticketId={1001} />);
  expect(await screen.findByText("No articles linked yet.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Link an article" }));
  await user.type(screen.getByRole("searchbox"), "guest");
  await waitFor(() => expect(lastSearch()).toEqual({ search: "guest" }));

  await user.click(await screen.findByRole("button", { name: "Link Set up guest Wi-Fi" }));
  const list = screen.getByRole("list", { name: "Linked articles" });
  const link = await within(list).findByRole("link", { name: "Set up guest Wi-Fi" });
  expect(link).toHaveAttribute("href", "/articles/1");
  expect(screen.queryByRole("button", { name: "Link Set up guest Wi-Fi" })).toBeNull();

  await user.click(screen.getByRole("button", { name: "Unlink Set up guest Wi-Fi" }));
  expect(await screen.findByText("No articles linked yet.")).toBeInTheDocument();
});
