/**
 * Shared domain types for the qotr Markdown corpus.
 *
 * Responsibility boundary: pure data contracts only; no I/O, no parsing logic,
 * no runtime dependencies. All modules import from here rather than defining
 * ad-hoc structural shapes.
 */

import type { LineEnding } from "../shared/text.ts";

export type { LineEnding };

/** Metadata block preceding the article summary. */
export interface DocumentHeader {
  /** Full first-line document title. */
  title: string;
  /** Raw update-time line, e.g. "更新时间：09-24 2026-09-24 16:23(UTC+8)". */
  updatedAtLine: string;
  /** Column/topic line, e.g. "栏目：AI Builders Digest　主题：…". */
  sectionLine: string;
  /** Extracted section name before the ideographic space separator. */
  column: string;
  /** Extracted topic after the 主题： marker. */
  topic: string;
  /** Hour portion of the update timestamp, when parseable. */
  updateHour: number | null;
}

/** GitHub artifact classification for a source URL. */
export type SourceKind = "commit" | "blob" | "other";

/** A single source-attributed snippet in the document tail. */
export interface SourceEntry {
  /** Snippet title line immediately preceding the 来源 line. */
  title: string;
  /** Raw line beginning with "| 来源：". */
  sourceLine: string;
  /** Parsed absolute URL from the source line. */
  url: string;
  /** Hostname of the source URL. */
  host: string;
  /** GitHub repository path segment ("owner/repo"), when present. */
  repository: string | null;
  /** GitHub artifact kind: "commit" | "blob" | "other". */
  kind: SourceKind;
  /** Zero-based line index of the title line in the original document. */
  lineIndex: number;
}

/** Parsed representation of one corpus document. */
export interface CorpusDocument {
  /** File name, e.g. "AAJXD53897.md". */
  fileName: string;
  /** Document header fields. */
  header: DocumentHeader;
  /** Text of the 摘要 section (excluding the "摘要" heading). */
  summary: string;
  /** Paragraphs of the 正文 section (excluding the "正文" heading). */
  bodyParagraphs: string[];
  /** Source-attributed tail entries in document order. */
  entries: SourceEntry[];
  /** Total number of lines in the source file. */
  lineCount: number;
  /** Raw file content, retained for exact-bytes verification. */
  raw: string;
}

/** Stable machine-readable diagnostic codes emitted by validation and scanning. */
export type DiagnosticCode =
  | "MISSING_TITLE"
  | "MISSING_UPDATED_AT"
  | "MISSING_SECTION"
  | "MISSING_SUMMARY"
  | "MISSING_BODY"
  | "ORPHAN_SOURCE"
  | "INVALID_SOURCE_URL"
  | "DUPLICATE_FILENAME"
  | "READ_ERROR"
  | "EMPTY_CORPUS";

/** Diagnostics emitted by validateCorpus; never throws on malformed input. */
export interface Diagnostic {
  /** File name (or "<corpus>" for corpus-wide issues). */
  fileName: string;
  /** Stable machine-readable diagnostic code. */
  code: DiagnosticCode;
  /** Human-readable explanation. */
  message: string;
  /** One-based line number, when applicable. */
  line?: number;
}

/** Aggregated inventory result for a corpus directory. */
export interface CorpusInventory {
  /** Absolute path of the scanned directory. */
  root: string;
  /** Number of Markdown files inspected. */
  fileCount: number;
  /** Distinct header title values -> count. */
  titles: Record<string, number>;
  /** Distinct section lines -> count. */
  sectionLines: Record<string, number>;
  /** Distinct update-time lines -> count. */
  updatedAtLines: Record<string, number>;
  /** Distinct source hosts -> count. */
  hosts: Record<string, number>;
  /** Distinct GitHub artifact kinds -> count. */
  kinds: Record<string, number>;
  /** Distinct snippet titles -> count. */
  snippetTitles: Record<string, number>;
  /** Distinct source URLs -> count. */
  sourceUrls: Record<string, number>;
  /** Distribution of source entry counts per document. */
  entriesPerDocument: Record<string, number>;
  /** Distribution of line counts per document. */
  linesPerDocument: Record<string, number>;
  /** Distribution of physical line endings. */
  lineEndings: Record<string, number>;
  /** Total source entries across all documents. */
  totalEntries: number;
  /** Total physical lines across all documents. */
  totalLines: number;
  /** Documents in sorted filename order. */
  documents: CorpusDocument[];
  /** Diagnostics collected during scanning. */
  diagnostics: Diagnostic[];
}
