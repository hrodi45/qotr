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
export function aggregateCorpus(
  root: string,
  documents: readonly CorpusDocument[],
  diagnostics: readonly Diagnostic[] = [],
): CorpusInventory {
  const titles: Record<string, number> = {};
  const sectionLines: Record<string, number> = {};
  const updatedAtLines: Record<string, number> = {};
  const hosts: Record<string, number> = {};
  const kinds: Record<string, number> = {};
  const snippetTitles: Record<string, number> = {};
  const sourceUrls: Record<string, number> = {};
  const entriesPerDocument: Record<string, number> = {};
  const linesPerDocument: Record<string, number> = {};
  const lineEndings: Record<string, number> = {};
  let totalEntries = 0;
  let totalLines = 0;

  for (const doc of documents) {
    countInto(titles, doc.header.title);
    countInto(sectionLines, doc.header.sectionLine);
    countInto(updatedAtLines, doc.header.updatedAtLine);
    countInto(entriesPerDocument, String(doc.entries.length));
    countInto(linesPerDocument, String(splitLines(doc.raw).length));
    countInto(lineEndings, detectLineEnding(doc.raw));
    totalEntries += doc.entries.length;
    totalLines += splitLines(doc.raw).length;

    for (const entry of doc.entries) {
      countInto(snippetTitles, entry.title);
      countInto(sourceUrls, entry.url);
      if (entry.host) countInto(hosts, entry.host);
      countInto(kinds, entry.kind);
    }
  }

  return {
    root,
    fileCount: documents.length,
    titles,
    sectionLines,
    updatedAtLines,
    hosts,
    kinds,
    snippetTitles,
    sourceUrls,
    entriesPerDocument,
    linesPerDocument,
    lineEndings,
    totalEntries,
    totalLines,
    documents: [...documents],
    diagnostics: [...diagnostics],
  };
}
