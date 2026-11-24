/**
 * Pure parsing routines for qotr corpus documents.
 *
 * Responsibility boundary: string -> structured data only. No filesystem,
 * no mutation of inputs, no assumptions about file naming. All boundary
 * checks return explicit values instead of throwing on malformed lines.
 */

import {
  BODY_HEADING,
  END_MARKER,
  GENERIC_URL_PATTERN,
  GITHUB_URL_PATTERN,
  SECTION_PREFIX,
  SOURCE_PREFIX,
  SUMMARY_HEADING,
  TOPIC_MARKER,
  UPDATED_PATTERN,
} from "./constants.ts";
import { detectLineEnding, splitLines, trimLine } from "../shared/text.ts";
import type { CorpusDocument, DocumentHeader, SourceEntry, SourceKind } from "./types.ts";

export {
  BODY_HEADING,
  END_MARKER,
  SECTION_PREFIX,
  SOURCE_PREFIX,
  SUMMARY_HEADING,
  UPDATED_PREFIX,
} from "./constants.ts";
export { detectLineEnding, splitLines } from "../shared/text.ts";

/** Parse the 更新时间 line, returning the hour in 24h form or null. */
export function parseUpdateHour(line: string): number | null {
  const match = UPDATED_PATTERN.exec(trimLine(line));
  if (!match) return null;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour;
}

/** Parse the first three header lines into typed fields. */
export function parseHeader(lines: readonly string[]): DocumentHeader {
  const title = trimLine(lines[0]);
  const updatedAtLine = trimLine(lines[2]);
  const sectionLine = trimLine(lines[4]);

  const topicIndex = sectionLine.indexOf(TOPIC_MARKER);
  const column = sectionLine.startsWith(SECTION_PREFIX)
    ? trimLine(sectionLine.slice(SECTION_PREFIX.length, topicIndex >= 0 ? topicIndex : undefined))
    : "";

  const topicIndex = sectionLine.indexOf(TOPIC_MARKER);
  const topic = topicIndex >= 0 ? sectionLine.slice(topicIndex + TOPIC_MARKER.length).trim() : "";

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
export function parseArticle(lines: readonly string[]): { summary: string; bodyParagraphs: string[] } {
  const summaryStart = lines.indexOf(SUMMARY_HEADING);
  const bodyStart = lines.indexOf(BODY_HEADING, summaryStart + 1);
  if (summaryStart < 0 || bodyStart < 0) {
    return { summary: "", bodyParagraphs: [] };
  }

  const summaryLines: string[] = [];
  for (let i = summaryStart + 1; i < bodyStart; i++) {
    const line = trimLine(lines[i]);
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
export function parseSourceLine(
  sourceLine: string,
): Pick<SourceEntry, "url" | "host" | "repository" | "kind"> | null {
  const trimmed = trimLine(sourceLine);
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
  const kind: SourceKind = github ? (github[3] as "commit" | "blob") : "other";
  return {
    url,
    host,
    repository: github ? `${github[1]}/${github[2]}` : null,
    kind,
  };
}

/** Parse all source-attributed entries in the snippet tail. */
export function parseEntries(lines: readonly string[]): SourceEntry[] {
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
    while (titleIndex >= 0 && !trimLine(lines[titleIndex])) titleIndex--;
    const title = titleIndex >= 0 ? trimLine(lines[titleIndex]) : "";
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
