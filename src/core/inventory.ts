/**
 * Corpus scanning and aggregation.
 *
 * Responsibility boundary: filesystem port + parser composition -> CorpusInventory.
 * Pure with respect to the corpus (read-only); never rewrites source documents.
 */

import { CORPUS_FILE_PATTERN, CORPUS_SCOPE } from "./constants.ts";
import { detectLineEnding, parseDocument, splitLines } from "./parser.ts";
import { countInto, formatCounts } from "../shared/text.ts";
import type { CorpusDocument, CorpusFs, CorpusInventory, Diagnostic } from "./types.ts";

export { formatCounts } from "../shared/text.ts";

/** Default filename predicate for corpus documents. */
export function isCorpusMarkdown(fileName: string): boolean {
  return CORPUS_FILE_PATTERN.test(fileName);
}

/** Aggregate parsed documents into a CorpusInventory with distribution tables. */
