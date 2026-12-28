import { strict as assert } from "node:assert";
import { test } from "node:test";
import { csvToJson, csvToMarkdown, detectDelimiter, parseCsv } from "../csv";

test("detects delimiter from the first line", () => {
  assert.equal(detectDelimiter("a,b\n1,2"), ",");
  assert.equal(detectDelimiter("a\tb\n1\t2"), "\t");
});

test("parses quoted fields with commas, quotes and newlines", () => {
  const table = parseCsv('name,note\n"Smith, Ann","line1\nline2"\n');
  assert.deepEqual(table.headers, ["name", "note"]);
  assert.deepEqual(table.rows, [["Smith, Ann", "line1\nline2"]]);
});

test("converts to a Markdown table escaping pipes", () => {
  const table = parseCsv("a,b\nx|y,z\n");
  const { text } = csvToMarkdown(table);
  assert.match(text, /^\| a \| b \|$/m);
  assert.match(text, /^\| --- \| --- \|$/m);
  assert.match(text, /^\| x\\\|y \| z \|$/m);
});

test("truncates rows when a limit is given", () => {
  const table = parseCsv("h\n1\n2\n3\n4");
  const { text, recordCount, truncated } = csvToMarkdown(table, 2);
  assert.equal(recordCount, 4);
  assert.equal(truncated, true);
  assert.equal(text.split("\n").length, 4); // header + separator + 2 rows
});

test("converts to JSON records padding short rows", () => {
  const table = parseCsv("a,b,c\n1\n2,3,4,5\n");
  const { text } = csvToJson(table);
  assert.deepEqual(JSON.parse(text), [
    { a: "1", b: "", c: "" },
    { a: "2", b: "3", c: "4" },
  ]);
});
