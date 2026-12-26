import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Ticket } from "../api";
import { Targets } from "./Targets";

const MINUTE = 60_000;
const now = Date.UTC(2026, 5, 15, 12);
const at = (minutes: number) => new Date(now + minutes * MINUTE).toISOString();

/** An Urgent ticket that is 50 minutes old, so its first reply is due in 10. */
const ticket: Ticket = {
  id: 1001,
  subject: "Tills are down",
  contact: { id: 1, name: "Ines Moreau" },
  organization: { id: 1, name: "Bluebird Bakery" },
  priority: "Urgent",
  status: "New",
  assignee: null,
  created_at: at(-50),
  first_answered_at: null,
  solved_at: null,
  reply_due_at: at(10),
  solve_due_at: at(190),
  rating: null,
};

beforeEach(() => {
  vi.useFakeTimers({ now });
});
afterEach(() => {
  vi.useRealTimers();
});

const shown = () => screen.getAllByRole("definition").map((target) => target.textContent);

test("the time left counts down, and the target becomes breached", () => {
  render(<Targets ticket={ticket} />);
  expect(shown()).toEqual(["10m left, close to its target", "3h 10m left"]);
  act(() => vi.advanceTimersByTime(5 * MINUTE));
  expect(shown()).toEqual(["5m left, close to its target", "3h 5m left"]);
  act(() => vi.advanceTimersByTime(7 * MINUTE));
  expect(shown()).toEqual(["Breached by 2m", "2h 58m left"]);
});

test("a finished target says how it ended", () => {
  const solved: Ticket = { ...ticket, status: "Solved", solved_at: at(250) };
  const { rerender } = render(<Targets ticket={{ ...solved, first_answered_at: at(-20) }} />);
  expect(shown()).toEqual(["Met", "Breached by 1h"]);
  rerender(<Targets ticket={{ ...solved, solved_at: at(-10) }} />);
  expect(shown()).toEqual(["No reply", "Met"]);
});
