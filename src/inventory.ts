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
