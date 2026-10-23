import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatDiagnostics, groupDiagnostics, validateCorpus, validateDocument } from "../src/core/validate.ts";
import { parseDocument } from "../src/core/parser.ts";
import { executeCommand, USAGE } from "../src/core/workflow.ts";
import * as legacyValidate from "../src/validate.ts";
import type { CorpusFs } from "../src/shared/contracts.ts";

const VALID = [
  "标题",
  "",
  "更新时间：09-24 2026-09-24 16:22(UTC+8)",
  "",
  "栏目：AI Builders Digest　主题：主题",
  "",
  "摘要",
  "摘要内容",
  "",
  "正文",
  "正文内容",
  "(完)",
  "",
  "新闻标题",
  "| 来源：https://github.com/acme/repo/commit/abc123",
].join("\r\n");

describe("core/validate", () => {
  it("passes structurally valid documents", () => {
    const doc = parseDocument("AAAAA11111.md", VALID);
    assert.deepEqual(validateDocument(doc), []);
    assert.deepEqual(validateCorpus([doc]), []);
    assert.equal(formatDiagnostics([]), "Validation passed: 0 diagnostics");
  });

  it("reports missing header, article and end marker", () => {
    const doc = parseDocument("AAAAA11111.md", "\n\n\n\n\n");
    const codes = validateDocument(doc).map((d) => d.code);
    assert.ok(codes.includes("MISSING_TITLE"));
    assert.ok(codes.includes("MISSING_UPDATED_AT"));
    assert.ok(codes.includes("MISSING_SECTION"));
    assert.ok(codes.includes("MISSING_SUMMARY"));
    assert.ok(codes.includes("MISSING_BODY"));
    assert.ok(codes.includes("EMPTY_CORPUS") === false);
  });

  it("reports invalid source URLs and orphan sources with line numbers", () => {
    const raw = [
      "标题", "", "更新时间：09-24 2026-09-24 16:22(UTC+8)", "",
      "栏目：AI Builders Digest　主题：主题", "",
      "摘要", "摘要内容", "", "正文", "正文内容", "(完)", "",
      "| 来源：https://github.com/acme/repo/commit/abc123",
      "标题", "| 来源：bad-url",
    ].join("\n");
    const diagnostics = validateDocument(parseDocument("AAAAA11111.md", raw));
    assert.deepEqual(diagnostics.map((d) => [d.code, d.line]), [
      ["ORPHAN_SOURCE", 14],
      ["INVALID_SOURCE_URL", 16],
    ]);
  });

  it("groups diagnostics and truncates detailed output beyond the limit", () => {
    const doc = parseDocument("AAAAA11111.md", "");
    const diagnostics = validateCorpus(Array.from({ length: 12 }, () => doc));
    assert.equal(groupDiagnostics(diagnostics).MISSING_TITLE, 12);
    const text = formatDiagnostics(diagnostics);
    assert.match(text, /Validation failed: \d+ diagnostic\(s\)/);
    assert.match(text, /\.\.\. and \d+ more/);
    assert.equal(text.split("\n").length, 53);
  });

  it("handles empty corpora and malformed document objects", () => {
    assert.equal(validateCorpus([])[0].code, "EMPTY_CORPUS");
    assert.equal(validateDocument(null as unknown as ReturnType<typeof parseDocument>)[0].code, "MISSING_TITLE");
    assert.equal(legacyValidate.validateCorpus, validateCorpus);
    assert.equal(legacyValidate.formatDiagnostics, formatDiagnostics);
  });
});

describe("core/workflow", () => {
  const fs: CorpusFs = {
    readdir: () => ["AAAAA11111.md"],
    readFile: () => VALID,
    exists: () => true,
  };

  it("executes inventory, validate and report commands", () => {
    const base = { help: false, root: "/corpus" } as const;
    assert.equal(executeCommand({ ...base, command: "inventory" }, fs).exitCode, 0);
    assert.match(executeCommand({ ...base, command: "inventory" }, fs).lines[0], /# Corpus inventory/);
    assert.equal(executeCommand({ ...base, command: "validate" }, fs).lines[0], "Validation passed: 0 diagnostics");
    const report = executeCommand({ ...base, command: "report" }, fs);
    assert.equal(report.exitCode, 0);
    assert.equal(report.lines.length, 4);
  });

  it("returns exit code 1 for diagnostics and 2 for filesystem errors", () => {
    const badFs: CorpusFs = { ...fs, readFile: () => { throw new Error("disk failure"); } };
    const failing = executeCommand({ command: "validate", root: "/corpus", help: false }, badFs);
    assert.equal(failing.exitCode, 2);
    assert.match(failing.error ?? "", /disk failure/);

    const diagnostics = executeCommand(
      { command: "validate", root: "/corpus", help: false },
      { ...fs, readFile: () => "" },
    );
    assert.equal(diagnostics.exitCode, 1);
  });

  it("returns usage text for help", () => {
    const result = executeCommand({ command: "inventory", root: "/corpus", help: true }, fs);
    assert.equal(result.exitCode, 0);
    assert.equal(result.lines[0], USAGE);
  });
});
