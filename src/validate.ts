/**
 * Structural validation for corpus documents.
 *
 * Responsibility boundary: CorpusDocument[] -> Diagnostic[]. Non-mutating,
 * deterministic, and tolerant of malformed inputs (reports rather than throws).
 */

import { END_MARKER, SOURCE_PREFIX, SUMMARY_HEADING, BODY_HEADING, parseSourceLine } from "./parser.ts";
import type { CorpusDocument, Diagnostic } from "./types.ts";

/** Validate required structural invariants for a single document. */
