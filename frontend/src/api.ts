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
  reply_due_at: string;
  solve_due_at: string;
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

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, options);
  if (!response.ok)
    throw new Error(`${options?.method ?? "GET"} ${path} failed: ${response.status}`);
  return response.json() as Promise<T>;
}

export function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
