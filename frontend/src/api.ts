/** Requests to the backend, and the shape of what it sends back. */

export const PRIORITIES = ["Low", "Normal", "High", "Urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUSES = ["New", "Open", "Waiting on customer", "Solved"] as const;
export type Status = (typeof STATUSES)[number];

export interface Person {
  id: number;
  name: string;
}

export interface Contact extends Person {
  job_title: string;
  email: string;
}

export interface Organization {
  id: number;
  name: string;
  industry: string;
  contacts: Contact[];
}

export interface Ticket {
  id: number;
  subject: string;
  contact: Person;
  organization: Person;
  priority: Priority;
  status: Status;
  assignee: Person | null;
  created_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
}

export interface TicketList {
  tickets: Ticket[];
  status_counts: Record<Status, number>;
}

export interface NewTicket {
  subject: string;
  message: string;
  contact_id: number;
  priority: Priority;
  assignee_id: number | null;
}

export interface ArticleSummary {
  id: number;
  title: string;
  category: string;
  /** The first paragraph of the body. */
  summary: string;
  updated_at: string;
  ticket_count: number;
}

export interface ArticleList {
  articles: ArticleSummary[];
  /** Every category, with how many articles match the search in each. */
  categories: { name: string; count: number }[];
}

/** What the team writes, for a new article or an edited one. */
export interface ArticleContent {
  title: string;
  category: string;
  body: string;
}

export interface Article extends ArticleContent {
  id: number;
  created_at: string;
  updated_at: string;
  tickets: Ticket[];
}

export class RequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, options);
  if (!response.ok)
    throw new RequestError(
      `${options?.method ?? "GET"} ${path} failed: ${response.status}`,
      response.status,
    );
  return response.json() as Promise<T>;
}

export function post<T>(path: string, body: unknown): Promise<T> {
  return send<T>("POST", path, body);
}

export function put<T>(path: string, body: unknown): Promise<T> {
  return send<T>("PUT", path, body);
}

function send<T>(method: string, path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
