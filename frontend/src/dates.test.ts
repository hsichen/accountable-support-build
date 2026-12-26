import { expect, test } from "vitest";
import { timeAgo } from "./dates";

const now = new Date(2026, 5, 15, 12, 0);
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();

test.each([
  [0, "Just now"],
  [0.5, "30 min ago"],
  [1, "1 hour ago"],
  [23.9, "23 hours ago"],
  [24, "1 day ago"],
  [24 * 6.9, "6 days ago"],
  [24 * 10, "5 Jun"],
  [24 * 200, "27 Nov 2025"],
])("%s hours ago shows as %s", (hours, expected) => {
  expect(timeAgo(ago(hours), now)).toBe(expected);
});
