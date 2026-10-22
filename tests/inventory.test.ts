import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { aggregateCorpus, formatInventory, isCorpusMarkdown, scanCorpus } from "../src/core/inventory.ts";
import { parseDocument } from "../src/core/parser.ts";
import * as legacyInventory from "../src/inventory.ts";
import type { CorpusFs } from "../src/shared/contracts.ts";

const DOC = [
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
  "| 来源：https://github.com/acme/repo/blob/main/f.md",
].join("\r\n");

function makeFs(files: Record<string, string>, opts: { failOn?: string; duplicates?: string[] } = {}): CorpusFs {
  return {
    readdir: () => [...Object.keys(files), ...(opts.duplicates ?? [])],
    readFile: (path) => {
      const name = path.split(/[\\/]/).pop() ?? path;
      if (opts.failOn === name) throw new Error("EACCES");
      return files[name] ?? "";
    },
    exists: (path) => (path.split(/[\\/]/).pop() ?? path) in files,
  };
}

describe("core/inventory", () => {
  it("matches corpus markdown filenames only", () => {
    assert.equal(isCorpusMarkdown("AAJXD53897.md"), true);
    assert.equal(isCorpusMarkdown("A1.md"), false);
    assert.equal(isCorpusMarkdown("README.md"), false);
    assert.equal(isCorpusMarkdown("AAAAA11111.txt"), false);
    assert.equal(isCorpusMarkdown("abcdefghij.md"), false);
  });

  it("aggregates distributions from parsed documents", () => {
    const docs = [parseDocument("AAAAA11111.md", DOC), parseDocument("BBBBB22222.md", DOC)];
    const inv = aggregateCorpus("/corpus", docs);
    assert.equal(inv.fileCount, 2);
    assert.equal(inv.totalEntries, 2);
    assert.equal(inv.totalLines, DOC.split(/\r?\n/).length * 2);
    assert.deepEqual(inv.hosts, { "github.com": 2 });
    assert.deepEqual(inv.kinds, { blob: 2 });
    assert.deepEqual(inv.lineEndings, { CRLF: 2 });
    assert.equal(inv.documents.length, 2);
    assert.notEqual(inv.documents, docs);
    assert.match(formatInventory(inv), /Documents: 2/);
    assert.match(formatInventory(inv), /Line endings: CRLF=2/);
  });

  it("scans a directory in sorted order and reports empty corpora", () => {
    const fs = makeFs({ "BBBBB22222.md": DOC, "AAAAA11111.md": DOC, "notes.md": "ignored" });
    const inv = scanCorpus("/corpus", fs);
    assert.deepEqual(inv.documents.map((d) => d.fileName), ["AAAAA11111.md", "BBBBB22222.md"]);
    assert.equal(inv.diagnostics.length, 0);

    const empty = scanCorpus("/empty", makeFs({ "README.md": "hi" }));
    assert.equal(empty.fileCount, 0);
    assert.equal(empty.diagnostics[0].code, "EMPTY_CORPUS");
  });

  it("reports duplicate filenames and read errors without throwing", () => {
    const fs = makeFs({ "AAAAA11111.md": DOC, "BBBBB22222.md": DOC }, {
      failOn: "BBBBB22222.md",
      duplicates: ["AAAAA11111.md"],
    });
    const inv = scanCorpus("/corpus", fs);
    assert.equal(inv.fileCount, 1);
    assert.deepEqual(inv.diagnostics.map((d) => d.code), ["DUPLICATE_FILENAME", "READ_ERROR"]);
    assert.match(inv.diagnostics[1].message, /EACCES/);
  });

  it("preserves legacy wrapper exports and default fs argument", () => {
    assert.equal(legacyInventory.scanCorpus, scanCorpus);
    assert.equal(legacyInventory.formatCounts, legacyInventory.formatCounts);
    assert.equal(typeof legacyInventory.createNodeFs, "function");
    assert.equal(typeof legacyInventory.parseDocument, "function");
  });
});
