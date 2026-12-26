import { expect, test } from "vitest";
import { duration, plural, weekLabel } from "./format";

test.each([
  [0.004, "0 min"],
  [0.7, "42 min"],
  [0.999, "1 hour"],
  [1, "1 hour"],
  [3.46, "3.5 hours"],
  [23.98, "1 day"],
  [36, "1.5 days"],
  [168, "7 days"],
])("%s hours is %s", (hours, expected) => {
  expect(duration(hours)).toBe(expected);
});

test("a week is named by its Monday, whatever the time zone", () => {
  expect(weekLabel("2026-12-21")).toBe("21 Dec");
});

test("one of something is singular", () => {
  expect(plural(1, "ticket")).toBe("1 ticket");
  expect(plural(0, "ticket")).toBe("0 tickets");
});
