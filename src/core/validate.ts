/**
 * Structural validation for corpus documents.
 *
 * Responsibility boundary: CorpusDocument[] -> Diagnostic[]. Non-mutating,
 * deterministic, and tolerant of malformed inputs (reports rather than throws).
 */

import {
  BODY_HEADING,
  CORPUS_SCOPE,
  DIAGNOSTIC_DETAIL_LIMIT,
  END_MARKER,
  SOURCE_PREFIX,
  SUMMARY_HEADING,
} from "./constants.ts";
import { CONFIG_RANGES, DEFAULT_CONFIG, resolveConfig } from "./config.ts";
import { parseSourceLine, splitLines } from "./parser.ts";
import { frequencyOf, trimLine } from "../shared/text.ts";
import { requireIntegerInRange } from "../shared/errors.ts";
import type { CorpusDocument, Diagnostic } from "./types.ts";

/** Validate required structural invariants for a single document. */
export function validateDocument(doc: CorpusDocument): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (!doc || typeof doc !== "object") {
    return [{ fileName: "<unknown>", code: "MISSING_TITLE", message: "Document is not an object" }];
  }
  const push = (code: Diagnostic["code"], message: string, line?: number) => {
    diagnostics.push({ fileName: doc.fileName ?? "<unknown>", code, message, line });
  };

  if (!doc.header?.title) push("MISSING_TITLE", "First line is empty", 1);
  if (!doc.header?.updatedAtLine) push("MISSING_UPDATED_AT", "Update-time line is missing", 3);
  if (!doc.header?.sectionLine) push("MISSING_SECTION", "Column/topic line is missing", 5);
  if (!doc.summary) push("MISSING_SUMMARY", "摘要 section is empty or missing");
  if (!doc.bodyParagraphs?.length) push("MISSING_BODY", "正文 section is empty or missing");

  const lines = splitLines(doc.raw ?? "");
  for (let i = 0; i < lines.length; i++) {
    const trimmed = trimLine(lines[i]);
    if (!trimmed.startsWith(SOURCE_PREFIX)) continue;
    if (!parseSourceLine(trimmed)) {
      push("INVALID_SOURCE_URL", `Malformed source line: ${trimmed}`, i + 1);
    } else if (i === 0 || !trimLine(lines[i - 1])) {
      push("ORPHAN_SOURCE", "Source line has no preceding snippet title", i + 1);
    }
  }

  // Ensure the article body is terminated before the snippet tail begins.
  if (!lines.some((line) => trimLine(line) === END_MARKER)) {
    push("MISSING_BODY", `Article end marker "${END_MARKER}" not found`);
  }
  if (lines.indexOf(SUMMARY_HEADING) < 0 || lines.indexOf(BODY_HEADING) < 0) {
    push("MISSING_SUMMARY", "Required 摘要 or 正文 heading is missing");
  }

  return diagnostics;
}

/** Validate an entire corpus and flatten diagnostics in document order. */
export function validateCorpus(documents: readonly CorpusDocument[]): Diagnostic[] {
  if (!documents?.length) {
    return [{
      fileName: CORPUS_SCOPE,
      code: "EMPTY_CORPUS",
      message: "No corpus documents to validate",
    }];
  }
  return documents.flatMap(validateDocument);
}

/** Group diagnostics by their stable code for reporting. */
export function groupDiagnostics(diagnostics: readonly Diagnostic[]): Record<string, number> {
  return frequencyOf((diagnostics ?? []).map((diagnostic) => diagnostic.code));
}

/** Format diagnostics for CLI output, honoring diagnosticDetailLimit. */
export function formatDiagnostics(
  diagnostics: readonly Diagnostic[],
  detailLimit: number = DEFAULT_CONFIG.diagnosticDetailLimit,
): string {
  const { min, max } = CONFIG_RANGES.diagnosticDetailLimit;
  const limit = requireIntegerInRange(detailLimit, "diagnosticDetailLimit", min, max);
  if (!diagnostics?.length) return "Validation passed: 0 diagnostics";
  const header = `Validation failed: ${diagnostics.length} diagnostic(s)`;
  const details = diagnostics
    .slice(0, limit)
    .map((d) => `  ${d.fileName}${d.line ? `:${d.line}` : ""} [${d.code}] ${d.message}`);
  const footer = diagnostics.length > limit
    ? `  ... and ${diagnostics.length - limit} more`
    : "";
  return [header, ...details, footer].filter(Boolean).join("\n");
}

/** Format diagnostics using a resolved (or partially overridden) config. */
export function formatDiagnosticsWithConfig(
  diagnostics: readonly Diagnostic[],
  config?: Parameters<typeof resolveConfig>[0],
): string {
  return formatDiagnostics(diagnostics, resolveConfig(config).diagnosticDetailLimit);
}
