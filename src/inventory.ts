/**
 * Backwards-compatible re-export of corpus scanning and aggregation.
 *
 * Moved to ./core/inventory.ts; the Node filesystem adapter now lives in
 * ./adapters/nodeFs.ts. The default fs argument preserves the legacy
 * ergonomic signature for existing callers.
 */

import { createNodeFs } from "./adapters/nodeFs.ts";
import { scanCorpus as scanCorpusCore } from "./core/inventory.ts";
import type { CorpusFs } from "./shared/contracts.ts";
import type { CorpusInventory } from "./core/types.ts";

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

/** Format a frequency table as "key=value, ..." sorted by descending count. */
export function formatCounts(table: Record<string, number>): string {
  const parts = Object.entries(table)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key, count]) => `${key || "<empty>"}=${count}`);
  return parts.length ? parts.join(", ") : "<none>";
}
