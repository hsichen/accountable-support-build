import { expect, test } from "vitest";
import type { Ticket } from "./api";
import { duration, targetProgress } from "./sla";

const HOUR = 3_600_000;
const created = Date.UTC(2026, 5, 15, 12);
const at = (hours: number) => new Date(created + hours * HOUR).toISOString();

/** A High ticket: 4 hours to the first reply, and a day to solve it. */
const ticket = (answered: number | null, solved: number | null): Ticket => ({
  id: 1001,
  subject: "Wi-Fi keeps dropping out",
  contact: { id: 1, name: "Jonas Weber" },
  organization: { id: 1, name: "Kestrel Freight" },
  priority: "High",
  status: solved === null ? "Open" : "Solved",
  assignee: null,
  created_at: at(0),
  first_answered_at: answered === null ? null : at(answered),
  solved_at: solved === null ? null : at(solved),
  reply_due_at: at(4),
  solve_due_at: at(24),
  rating: null,
});

test.each([
  // Hours to the answer, to solving and to now, then the state of each target
  [null, null, 1, "on time", "on time"],
  [null, null, 3.1, "on time", "on time"],
  [null, null, 3.2, "close", "on time"],
  [null, null, 4, "close", "on time"],
  [null, null, 4.01, "breached", "on time"],
  [2, null, 5, "met", "on time"],
  [4, null, 20, "met", "close"],
  [5, null, 25, "breached", "breached"],
  [2, 23, 500, "met", "met"],
  [2, 25, 500, "met", "breached"],
  // Solved without a reply
  [null, 3, 500, "met", "met"],
  [null, 5, 500, "breached", "met"],
])("answered %s, solved %s, now %s: reply %s, solve %s", (answered, solved, now, reply, solve) => {
  const progress = (target: "reply" | "solve") =>
    targetProgress(ticket(answered, solved), target, created + now * HOUR);
  expect(progress("reply").state).toBe(reply);
  expect(progress("solve").state).toBe(solve);
  expect(progress("solve").isRunning).toBe(solved === null);
});

test("time stops counting when the target is done", () => {
  expect(targetProgress(ticket(1, null), "reply", created + 9 * HOUR).left).toBe(3 * HOUR);
  expect(targetProgress(ticket(1, null), "solve", created + 9 * HOUR).left).toBe(15 * HOUR);
});

test.each([
  [0.01, "under 1m"],
  [0.75, "45m"],
  [1, "1h"],
  [3.5, "3h 30m"],
  [24, "1d"],
  [52.9, "2d 4h"],
  [-1.25, "1h 15m"],
])("%s hours shows as %s", (hours, expected) => {
  expect(duration(hours * HOUR)).toBe(expected);
});
