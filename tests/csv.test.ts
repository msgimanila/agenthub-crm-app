import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, toCsv } from "../lib/csv.ts";

test("parses plain rows", () => {
  assert.deepEqual(parseCsv("a,b\n1,2\n"), [["a", "b"], ["1", "2"]]);
});

test("handles quoted commas, doubled quotes and new lines inside fields", () => {
  assert.deepEqual(parseCsv('name,notes\n"Lee, Ana","said ""hi""\nthen left"'), [
    ["name", "notes"],
    ["Lee, Ana", 'said "hi"\nthen left'],
  ]);
});

test("handles CRLF, a byte-order mark and blank lines", () => {
  assert.deepEqual(parseCsv("﻿name\r\n\r\nAna\r\n"), [["name"], ["Ana"]]);
});

test("round-trips through toCsv", () => {
  const rows = [["name", "notes"], ["Lee, Ana", 'say "hi"']];
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
});
