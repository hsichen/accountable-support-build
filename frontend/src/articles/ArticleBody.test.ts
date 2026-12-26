import { expect, test } from "vitest";
import { readBlocks } from "./ArticleBody";

test("blank lines separate paragraphs, and line breaks are kept", () => {
  expect(readBlocks("One\ntwo\n\n\nThree")).toEqual([
    { kind: "text", lines: ["One", "two"] },
    { kind: "text", lines: ["Three"] },
  ]);
});

test("numbered lines become steps, with or without a blank line around them", () => {
  expect(readBlocks("Do this:\n1. Open it.\n2. Close it.\nDone.\n\n3. Again.")).toEqual([
    { kind: "text", lines: ["Do this:"] },
    { kind: "steps", start: 1, lines: ["Open it.", "Close it."] },
    { kind: "text", lines: ["Done."] },
    { kind: "steps", start: 3, lines: ["Again."] },
  ]);
});

test("a number inside a sentence isn't a step", () => {
  expect(readBlocks("Wait 5 minutes.\n3.5 GB is enough.")).toEqual([
    { kind: "text", lines: ["Wait 5 minutes.", "3.5 GB is enough."] },
  ]);
});
