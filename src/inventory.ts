/**
 * Corpus scanning and aggregation.
 *
 * Responsibility boundary: filesystem port + parser composition -> CorpusInventory.
 * Pure with respect to the corpus (read-only); never rewrites source documents.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { parseDocument, detectLineEnding } from "./parser.ts";
import type { CorpusDocument, CorpusFs, CorpusInventory, Diagnostic } from "./types.ts";

/** Default filename predicate for corpus documents. */
export function isCorpusMarkdown(fileName: string): boolean {
  return /^[A-Z0-9]{5,12}\.md$/.test(fileName);
}

/** Increment a count bucket in a frequency table. */
export function countInto(table: Record<string, number>, key: string): void {
  table[key] = (table[key] ?? 0) + 1;
}

/** Build a frequency table from string values. */
export function frequencyOf(values: Iterable<string>): Record<string, number> {
  const table: Record<string, number> = {};
  for (const value of values) countInto(table, value);
  return table;
}

/** Create a filesystem adapter backed by Node's built-in fs module. */
export function createNodeFs(): CorpusFs {
  return {
    readdir: (dir) => readdirSync(dir),
    readFile: (file) => readFileSync(file, "utf8"),
    exists: (file) => existsSync(file),
  };
}

/** Scan a directory and aggregate document structure, sources and diagnostics. */
export function scanCorpus(root: string, fs: CorpusFs = createNodeFs()): CorpusInventory {
  const diagnostics: Diagnostic[] = [];
  const fileNames = fs.readdir(root).filter(isCorpusMarkdown).sort();
  if (fileNames.length === 0) {
    diagnostics.push({
      fileName: "<corpus>",
      code: "EMPTY_CORPUS",
      message: `No corpus Markdown documents found in ${root}`,
    });
  }

  const documents: CorpusDocument[] = [];
  const seen = new Set<string>();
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

  for (const fileName of fileNames) {
    if (seen.has(fileName)) {
      diagnostics.push({
        fileName,
        code: "DUPLICATE_FILENAME",
        message: `Duplicate corpus filename: ${fileName}`,
      });
      continue;
    }
    seen.add(fileName);

    const raw = fs.readFile(`${root}/${fileName}`);
    const doc = parseDocument(fileName, raw);
    documents.push(doc);

    countInto(titles, doc.header.title);
    countInto(sectionLines, doc.header.sectionLine);
    countInto(updatedAtLines, doc.header.updatedAtLine);
    countInto(entriesPerDocument, String(doc.entries.length));
    countInto(linesPerDocument, String(doc.lineCount));
    countInto(lineEndings, detectLineEnding(raw));
    totalEntries += doc.entries.length;
    totalLines += doc.lineCount;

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
    documents,
    diagnostics,
  };
}
