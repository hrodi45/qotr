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

export const UPDATED_PATTERN =
  /^更新时间：\S+\s+(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})\(UTC([+-]\d{2})\)$/;
export const GITHUB_URL_PATTERN = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/(commit|blob)\//;
export const GENERIC_URL_PATTERN = /^https?:\/\/[^\s]+$/;
export const CORPUS_FILE_PATTERN = /^[A-Z0-9]{5,12}\.md$/;

/** Maximum number of individual diagnostics printed by formatDiagnostics. */
export const DIAGNOSTIC_DETAIL_LIMIT = 50;

/** Synthetic file name used for corpus-level diagnostics. */
export const CORPUS_SCOPE = "<corpus>";
