/**
 * Corpus scanning and aggregation.
 *
 * Responsibility boundary: filesystem port + parser composition -> CorpusInventory.
 * Pure with respect to the corpus (read-only); never rewrites source documents.
 */

import { CORPUS_FILE_PATTERN, CORPUS_SCOPE } from "./constants.ts";
import { resolveConfig } from "./config.ts";
import { detectLineEnding, parseDocument, splitLines } from "./parser.ts";
import { countInto, formatCounts } from "../shared/text.ts";
import { requireNonEmptyString, requireObject, wrapError } from "../shared/errors.ts";
import { redactText } from "../shared/redact.ts";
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

/** Scan a directory and aggregate document structure, sources and diagnostics. */
export function scanCorpus(
  root: string,
  fs: CorpusFs,
  config: Partial<Pick<import("./config.ts").ToolConfig, "maxFileBytes" | "maxDocuments">> = {},
): CorpusInventory {
  const validatedRoot = requireNonEmptyString(root, "root");
  requireObject(fs, "fs");
  if (typeof fs.readdir !== "function" || typeof fs.readFile !== "function") {
    throw new TypeError("fs must provide readdir() and readFile() functions");
  }
  const resolved = resolveConfig({ ...config, root: validatedRoot });
  const maxDocuments = resolved.maxDocuments;
  const maxFileBytes = resolved.maxFileBytes;

  const diagnostics: Diagnostic[] = [];
  const fileNames = fs.readdir(validatedRoot).filter(isCorpusMarkdown).sort();
  if (fileNames.length === 0) {
    diagnostics.push({
      fileName: CORPUS_SCOPE,
      code: "EMPTY_CORPUS",
      message: `No corpus Markdown documents found in ${validatedRoot}`,
    });
  }
  if (fileNames.length > maxDocuments) {
    throw new RangeError(
      `Corpus size limit exceeded: ${fileNames.length} documents > maxDocuments=${maxDocuments}`,
    );
  }

  const documents: CorpusDocument[] = [];
  const seen = new Set<string>();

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

    try {
      const raw = fs.readFile(`${validatedRoot}/${fileName}`);
      if (Buffer.byteLength(raw, "utf8") > maxFileBytes) {
        diagnostics.push({
          fileName,
          code: "READ_ERROR",
          message: `File ${fileName} exceeds maxFileBytes=${maxFileBytes}`,
        });
        continue;
      }
      documents.push(parseDocument(fileName, raw));
    } catch (error) {
      diagnostics.push({
        fileName,
        code: "READ_ERROR",
        message: `Unable to read ${fileName}: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  return aggregateCorpus(validatedRoot, documents, diagnostics);
}

/** Render a compact human-readable inventory summary. */
export function formatInventory(inventory: CorpusInventory): string {
  const lines = [
    "# Corpus inventory",
    `Root: ${inventory.root}`,
    `Documents: ${inventory.fileCount}`,
    `Total lines: ${inventory.totalLines}`,
    `Total source entries: ${inventory.totalEntries}`,
    `Distinct titles: ${Object.keys(inventory.titles).length}`,
    `Distinct section lines: ${Object.keys(inventory.sectionLines).length}`,
    `Distinct update lines: ${Object.keys(inventory.updatedAtLines).length}`,
    `Distinct snippet titles: ${Object.keys(inventory.snippetTitles).length}`,
    `Distinct source URLs: ${Object.keys(inventory.sourceUrls).length}`,
    `Hosts: ${formatCounts(inventory.hosts)}`,
    `Artifact kinds: ${formatCounts(inventory.kinds)}`,
    `Entries per document: ${formatCounts(inventory.entriesPerDocument)}`,
    `Lines per document: ${formatCounts(inventory.linesPerDocument)}`,
    `Line endings: ${formatCounts(inventory.lineEndings)}`,
    `Diagnostics: ${inventory.diagnostics.length}`,
  ];
  return lines.join("\n");
}
