/**
 * Backwards-compatible re-export of pure parsing routines.
 *
 * Responsibility boundary: string -> structured data only. No filesystem,
 * no mutation of inputs, no assumptions about file naming. All boundary
 * checks return explicit values instead of throwing on malformed lines.
 */

import type { CorpusDocument, DocumentHeader, SourceEntry } from "./types.ts";

export const SOURCE_PREFIX = "| 来源：";
export const UPDATED_PREFIX = "更新时间：";
export const SECTION_PREFIX = "栏目：";
export const SUMMARY_HEADING = "摘要";
export const BODY_HEADING = "正文";
export const END_MARKER = "(完)";

const UPDATED_PATTERN = /^更新时间：\S+\s+(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})\(UTC([+-]\d{2})\)$/;
const GITHUB_URL_PATTERN = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/(commit|blob)\//;
const GENERIC_URL_PATTERN = /^https?:\/\/[^\s]+$/;

/** Split text into lines while preserving CRLF/LF detection separately. */
export function splitLines(raw: string): string[] {
  return raw.split(/\r?\n/);
}

/** Detect the physical line-ending style of a raw file. */
export function detectLineEnding(raw: string): "CRLF" | "LF" | "MIXED" {
  const crlf = (raw.match(/\r\n/g) ?? []).length;
  const total = (raw.match(/\r?\n/g) ?? []).length;
  if (crlf === 0) return "LF";
  return crlf === total ? "CRLF" : "MIXED";
}

/** Parse the 更新时间 line, returning the hour in 24h form or null. */
export function parseUpdateHour(line: string): number | null {
  const match = UPDATED_PATTERN.exec(line.trim());
  if (!match) return null;
  const hour = Number(match[4]);
  return hour >= 0 && hour <= 23 ? hour : null;
}

/** Parse the first three header lines into typed fields. */
export function parseHeader(lines: string[]): DocumentHeader {
  const title = (lines[0] ?? "").trim();
  const updatedAtLine = (lines[2] ?? "").trim();
  const sectionLine = (lines[4] ?? "").trim();

  const column = sectionLine.startsWith(SECTION_PREFIX)
    ? sectionLine.slice(SECTION_PREFIX.length).split(/[\s\u3000]+/)[0] ?? ""
    : "";

  const topicIndex = sectionLine.indexOf("主题：");
  const topic = topicIndex >= 0 ? sectionLine.slice(topicIndex + "主题：".length).trim() : "";

  return {
    title,
    updatedAtLine,
    sectionLine,
    column,
    topic,
    updateHour: parseUpdateHour(updatedAtLine),
  };
}

/** Extract the 摘要 text and 正文 paragraphs from the opening article block. */
export function parseArticle(lines: string[]): { summary: string; bodyParagraphs: string[] } {
  const summaryStart = lines.indexOf(SUMMARY_HEADING);
  const bodyStart = lines.indexOf(BODY_HEADING, summaryStart + 1);
  if (summaryStart < 0 || bodyStart < 0) {
    return { summary: "", bodyParagraphs: [] };
  }

  const summaryLines: string[] = [];
  for (let i = summaryStart + 1; i < bodyStart; i++) {
    const line = lines[i]?.trim() ?? "";
    if (line) summaryLines.push(line);
  }

  const bodyParagraphs: string[] = [];
  let current: string[] = [];
  for (let i = bodyStart + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (trimmed === END_MARKER) {
      if (current.length) bodyParagraphs.push(current.join("\n"));
      break;
    }
    // Snippet tail has begun: a 来源 line or non-blank line carrying a source URL.
    if (trimmed.startsWith(SOURCE_PREFIX) || trimmed.startsWith("http")) {
      if (current.length) bodyParagraphs.push(current.join("\n"));
      break;
    }
    if (trimmed) {
      current.push(trimmed);
    } else if (current.length) {
      bodyParagraphs.push(current.join("\n"));
      current = [];
    }
  }
  if (current.length) bodyParagraphs.push(current.join("\n"));

  return { summary: summaryLines.join("\n"), bodyParagraphs };
}

/** Parse a single "| 来源：<url>" line into URL metadata. Returns null when malformed. */
export function parseSourceLine(sourceLine: string): Pick<SourceEntry, "url" | "host" | "repository" | "kind"> | null {
  const trimmed = sourceLine.trim();
  if (!trimmed.startsWith(SOURCE_PREFIX)) return null;
  const url = trimmed.slice(SOURCE_PREFIX.length).trim();
  if (!GENERIC_URL_PATTERN.test(url)) return null;

  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }

  const github = GITHUB_URL_PATTERN.exec(url);
  return {
    url,
    host,
    repository: github ? `${github[1]}/${github[2]}` : null,
    kind: github ? (github[3] as "commit" | "blob") : "other",
  };
}

/** Parse all source-attributed entries in the snippet tail. */
export function parseEntries(lines: string[]): SourceEntry[] {
  const entries: SourceEntry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!line.trim().startsWith(SOURCE_PREFIX)) continue;
    const parsed = parseSourceLine(line);
    if (!parsed) {
      entries.push({
        title: "",
        sourceLine: line,
        url: "",
        host: "",
        repository: null,
        kind: "other",
        lineIndex: i,
      });
      continue;
    }
    // Walk backwards over blank lines to find the nearest non-empty title line.
    let titleIndex = i - 1;
    while (titleIndex >= 0 && !(lines[titleIndex] ?? "").trim()) titleIndex--;
    const title = titleIndex >= 0 ? (lines[titleIndex] ?? "").trim() : "";
    entries.push({ ...parsed, title, sourceLine: line, lineIndex: titleIndex });
  }
  return entries;
}

/** Parse a complete document from its raw text and file name. */
export function parseDocument(fileName: string, raw: string): CorpusDocument {
  const lines = splitLines(raw);
  return {
    fileName,
    header: parseHeader(lines),
    ...parseArticle(lines),
    entries: parseEntries(lines),
    lineCount: lines.length,
    raw,
  };
}
