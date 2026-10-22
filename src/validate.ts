/**
 * Backwards-compatible re-export of structural validation routines.
 *
 * Responsibility boundary: CorpusDocument[] -> Diagnostic[]. Non-mutating,
 * deterministic, and tolerant of malformed inputs (reports rather than throws).
 */

import { END_MARKER, SOURCE_PREFIX, SUMMARY_HEADING, BODY_HEADING, parseSourceLine } from "./parser.ts";
import type { CorpusDocument, Diagnostic } from "./types.ts";

/** Validate required structural invariants for a single document. */
export function validateDocument(doc: CorpusDocument): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const push = (code: Diagnostic["code"], message: string, line?: number) => {
    diagnostics.push({ fileName: doc.fileName, code, message, line });
  };

  if (!doc.header.title) push("MISSING_TITLE", "First line is empty", 1);
  if (!doc.header.updatedAtLine) push("MISSING_UPDATED_AT", "Update-time line is missing", 3);
  if (!doc.header.sectionLine) push("MISSING_SECTION", "Column/topic line is missing", 5);
  if (!doc.summary) push("MISSING_SUMMARY", "摘要 section is empty or missing");
  if (doc.bodyParagraphs.length === 0) push("MISSING_BODY", "正文 section is empty or missing");

  const lines = doc.raw.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? "").trim();
    if (!trimmed.startsWith(SOURCE_PREFIX)) continue;
    if (!parseSourceLine(trimmed)) {
      push("INVALID_SOURCE_URL", `Malformed source line: ${trimmed}`, i + 1);
    } else if (i === 0 || !(lines[i - 1] ?? "").trim()) {
      push("ORPHAN_SOURCE", "Source line has no preceding snippet title", i + 1);
    }
  }

  // Ensure the article body is terminated before the snippet tail begins.
  if (!lines.some((line) => line.trim() === END_MARKER)) {
    push("MISSING_BODY", `Article end marker "${END_MARKER}" not found`);
  }
  if (lines.indexOf(SUMMARY_HEADING) < 0 || lines.indexOf(BODY_HEADING) < 0) {
    push("MISSING_SUMMARY", "Required 摘要 or 正文 heading is missing");
  }

  return diagnostics;
}

/** Validate an entire corpus and flatten diagnostics in document order. */
export function validateCorpus(documents: readonly CorpusDocument[]): Diagnostic[] {
  if (documents.length === 0) {
    return [{
      fileName: "<corpus>",
      code: "EMPTY_CORPUS",
      message: "No corpus documents to validate",
    }];
  }
  return documents.flatMap(validateDocument);
}

/** Group diagnostics by their stable code for reporting. */
export function groupDiagnostics(diagnostics: readonly Diagnostic[]): Record<string, number> {
  const grouped: Record<string, number> = {};
  for (const diagnostic of diagnostics) {
    grouped[diagnostic.code] = (grouped[diagnostic.code] ?? 0) + 1;
  }
  return grouped;
}

/** Format diagnostics for CLI output. */
export function formatDiagnostics(diagnostics: readonly Diagnostic[]): string {
  if (diagnostics.length === 0) return "Validation passed: 0 diagnostics";
  const header = `Validation failed: ${diagnostics.length} diagnostic(s)`;
  const details = diagnostics
    .slice(0, 50)
    .map((d) => `  ${d.fileName}${d.line ? `:${d.line}` : ""} [${d.code}] ${d.message}`);
  const footer = diagnostics.length > 50 ? `  ... and ${diagnostics.length - 50} more` : "";
  return [header, ...details, footer].filter(Boolean).join("\n");
}
