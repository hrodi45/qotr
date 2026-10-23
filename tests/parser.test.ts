import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseArticle,
  parseDocument,
  parseEntries,
  parseHeader,
  parseSourceLine,
  parseUpdateHour,
} from "../src/core/parser.ts";
import * as legacyParser from "../src/parser.ts";

const SAMPLE = [
  "示例标题",
  "",
  "更新时间：09-24 2026-09-24 16:22(UTC+8)",
  "",
  "栏目：AI Builders Digest　主题：示例主题",
  "",
  "摘要",
  "这是一段摘要。",
  "",
  "正文",
  "第一段正文。",
  "",
  "第二段正文。",
  "(完)",
  "",
  "芯片进展新闻",
  "| 来源：https://github.com/acme/repo/commit/abc123",
  "",
  "另一条新闻",
  "| 来源：https://example.com/article",
  "",
  "坏来源新闻",
  "| 来源：not-a-url",
].join("\r\n");

describe("core/parser", () => {
  it("parses header fields and update hour", () => {
    const lines = SAMPLE.split(/\r?\n/);
    const header = parseHeader(lines);
    assert.equal(header.title, "示例标题");
    assert.equal(header.column, "AI Builders Digest");
    assert.equal(header.topic, "示例主题");
    assert.equal(header.updateHour, 16);
    assert.equal(parseUpdateHour("更新时间：09-24 2026-09-24 24:00(UTC+8)"), null);
    assert.equal(parseUpdateHour("更新时间：09-24 2026-09-24 16:60(UTC+8)"), null);
    assert.equal(parseUpdateHour("garbage"), null);
    assert.equal(parseHeader([]).title, "");
  });

  it("extracts summary and body paragraphs, stopping at the end marker", () => {
    const lines = SAMPLE.split(/\r?\n/);
    const article = parseArticle(lines);
    assert.equal(article.summary, "这是一段摘要。");
    assert.deepEqual(article.bodyParagraphs, ["第一段正文。", "第二段正文。"]);
    assert.deepEqual(parseArticle(["no headings"]), { summary: "", bodyParagraphs: [] });
  });

  it("parses source lines across GitHub and generic hosts", () => {
    const commit = parseSourceLine("| 来源：https://github.com/acme/repo/commit/abc123");
    assert.deepEqual(commit, {
      url: "https://github.com/acme/repo/commit/abc123",
      host: "github.com",
      repository: "acme/repo",
      kind: "commit",
    });
    const blob = parseSourceLine("| 来源：https://github.com/acme/repo/blob/main/readme.md");
    assert.equal(blob?.kind, "blob");
    const other = parseSourceLine("| 来源：https://example.com/article");
    assert.equal(other?.kind, "other");
    assert.equal(other?.repository, null);
    assert.equal(parseSourceLine("| 来源：not-a-url"), null);
    assert.equal(parseSourceLine("no prefix"), null);
  });

  it("parses entries and preserves line indices for malformed sources", () => {
    const lines = SAMPLE.split(/\r?\n/);
    const entries = parseEntries(lines);
    assert.equal(entries.length, 3);
    assert.equal(entries[0].title, "芯片进展新闻");
    assert.equal(entries[0].lineIndex, 15);
    assert.equal(entries[1].title, "另一条新闻");
    assert.equal(entries[1].host, "example.com");
    assert.equal(entries[2].url, "");
    assert.equal(entries[2].title, "");
    assert.equal(entries[2].lineIndex, lines.length - 1);
  });

  it("composes a full document and matches legacy re-exports", () => {
    const doc = parseDocument("AAAAA11111.md", SAMPLE);
    assert.equal(doc.fileName, "AAAAA11111.md");
    assert.equal(doc.entries.length, 3);
    assert.equal(doc.lineCount, SAMPLE.split(/\r?\n/).length);
    assert.equal(doc.raw, SAMPLE);
    assert.equal(legacyParser.parseDocument, parseDocument);
    assert.equal(legacyParser.parseSourceLine, parseSourceLine);
    assert.equal(legacyParser.detectLineEnding(SAMPLE), "CRLF");
  });
});
