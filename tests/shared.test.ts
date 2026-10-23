import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  countInto,
  detectLineEnding,
  formatCounts,
  frequencyOf,
  sortCountEntries,
  splitLines,
  trimLine,
} from "../src/shared/text.ts";
import { isNonEmptyString, requireNonEmptyString, toErrorMessage } from "../src/shared/errors.ts";

describe("shared/text", () => {
  it("splits LF and CRLF lines and tolerates non-string input", () => {
    assert.deepEqual(splitLines("a\nb"), ["a", "b"]);
    assert.deepEqual(splitLines("a\r\nb\r\n"), ["a", "b", ""]);
    assert.deepEqual(splitLines(undefined as unknown as string), []);
    assert.deepEqual(splitLines(""), [""]);
  });

  it("detects LF, CRLF, MIXED and empty line endings", () => {
    assert.equal(detectLineEnding("a\nb\n"), "LF");
    assert.equal(detectLineEnding("a\r\nb\r\n"), "CRLF");
    assert.equal(detectLineEnding("a\r\nb\n"), "MIXED");
    assert.equal(detectLineEnding(""), "LF");
    assert.equal(detectLineEnding(undefined as unknown as string), "LF");
    assert.equal(detectLineEnding("no newlines"), "LF");
  });

  it("trims lines defensively", () => {
    assert.equal(trimLine("  hello  "), "hello");
    assert.equal(trimLine(undefined), "");
    assert.equal(trimLine(null as unknown as string), "");
  });

  it("builds and formats frequency tables deterministically", () => {
    const table: Record<string, number> = {};
    countInto(table, "b");
    countInto(table, "a");
    countInto(table, "b");
    assert.deepEqual(table, { a: 1, b: 2 });
    assert.deepEqual(frequencyOf(["x", "y", "x"]), { x: 2, y: 1 });
    assert.deepEqual(sortCountEntries(table), [["b", 2], ["a", 1]]);
    assert.equal(formatCounts(table), "b=2, a=1");
    assert.equal(formatCounts({ "": 1 }), "<empty>=1");
    assert.equal(formatCounts({}), "<none>");
  });
});

describe("shared/errors", () => {
  it("guards non-empty strings", () => {
    assert.equal(isNonEmptyString(" ok "), true);
    assert.equal(isNonEmptyString("   "), false);
    assert.equal(isNonEmptyString(42), false);
    assert.equal(requireNonEmptyString(" path ", "root"), " path ");
    assert.throws(() => requireNonEmptyString("", "root"), /root must be a non-empty string/);
    assert.throws(() => requireNonEmptyString(null, "root"), /root must be a non-empty string/);
  });

  it("normalizes unknown thrown values into messages", () => {
    assert.equal(toErrorMessage(new Error("boom")), "boom");
    assert.equal(toErrorMessage("plain"), "plain");
    assert.equal(toErrorMessage(404), "404");
  });
});
