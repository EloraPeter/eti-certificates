import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, yes } from "../lib/certificates/csv.ts";

test("reads spreadsheet CSV with quoted commas and Windows line endings", () => {
  assert.deepEqual(
    parseCsv('Full Name,Email Address\r\n"Okoro, Ada",ada@example.com\r\n'),
    [["Full Name", "Email Address"], ["Okoro, Ada", "ada@example.com"]]
  );
});

test("preserves quoted line breaks and escaped quotes", () => {
  assert.deepEqual(
    parseCsv('Name,Notes\nAda,"First line\nShe said ""done""."'),
    [["Name", "Notes"], ["Ada", 'First line\nShe said "done".']]
  );
});

test("only explicit completion values count as yes", () => {
  for (const value of [" YES ", "true", "1", "completed"]) assert.equal(yes(value), true);
  for (const value of ["NO", "", "pending", undefined]) assert.equal(yes(value), false);
});
