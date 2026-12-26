import { expect, test } from "vitest";
import { DEFAULT_SORTING, nextSorting, readSorting, withChanges } from "./filters";

test("sorting comes from the address, and is newest first without one", () => {
  expect(readSorting(new URLSearchParams())).toEqual(DEFAULT_SORTING);
  expect(readSorting(new URLSearchParams("sort=subject&direction=asc"))).toEqual({
    sort: "subject",
    direction: "asc",
  });
});

test("clicking the sorted column reverses it", () => {
  expect(nextSorting({ sort: "subject", direction: "asc" }, "subject").direction).toBe("desc");
  expect(nextSorting({ sort: "subject", direction: "desc" }, "subject").direction).toBe("asc");
});

test("a newly clicked column starts with the most useful order", () => {
  expect(nextSorting(DEFAULT_SORTING, "customer").direction).toBe("asc");
  expect(nextSorting(DEFAULT_SORTING, "priority").direction).toBe("desc");
});

test("changes keep the other parameters, and empty values are removed", () => {
  const params = new URLSearchParams("search=wifi&status=New");
  expect(withChanges(params, { status: "", priority: "High" }).toString()).toBe(
    "search=wifi&priority=High",
  );
  expect(params.toString()).toBe("search=wifi&status=New");
});
