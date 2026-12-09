/**
 * Corpus format markers, patterns and display limits.
 *
 * Responsibility boundary: pure constants shared by core parsing, validation
 * and inventory aggregation.
 */

export const SOURCE_PREFIX = "| 来源：";
export const UPDATED_PREFIX = "更新时间：";
export const SECTION_PREFIX = "栏目：";
export const SUMMARY_HEADING = "摘要";
export const BODY_HEADING = "正文";
export const END_MARKER = "(完)";
export const TOPIC_MARKER = "主题：";

/**
 * Corpus update-time line, e.g. "更新时间：09-24 2026-09-24 16:22(UTC+8)".
 * Groups: (1) year, (2) month, (3) day, (4) hour, (5) minute, (6) UTC offset.
 */
export const UPDATED_PATTERN =
  /^更新时间：\S+\s+(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})\(UTC([+-]\d{2})\)$/;
export const GITHUB_URL_PATTERN = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/(commit|blob)\//;
export const GENERIC_URL_PATTERN = /^https?:\/\/[^\s]+$/;
/** Corpus document file names: 5 uppercase letters followed by 5 digits. */
export const CORPUS_FILE_PATTERN = /^[A-Z]{5}\d{5}\.md$/;

/** Canonical numeric limits shared by configuration, scanning and reporting. */
export const DEFAULT_LIMITS = Object.freeze({
  diagnosticDetailLimit: 50,
  maxFileBytes: 2 * 1024 * 1024,
  maxDocuments: 5000,
});

/** Maximum allowed value for each numeric configuration key. */
export const LIMIT_BOUNDS = Object.freeze({
  diagnosticDetailLimit: Object.freeze({ min: 1, max: 1000 }),
  maxFileBytes: Object.freeze({ min: 1, max: 16 * 1024 * 1024 }),
  maxDocuments: Object.freeze({ min: 1, max: 100_000 }),
});

/** Maximum number of individual diagnostics printed by formatDiagnostics. */
export const DIAGNOSTIC_DETAIL_LIMIT = DEFAULT_LIMITS.diagnosticDetailLimit;

/** Synthetic file name used for corpus-level diagnostics. */
export const CORPUS_SCOPE = "<corpus>";
