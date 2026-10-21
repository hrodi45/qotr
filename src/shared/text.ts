/**
 * Generic text and frequency-table utilities.
 *
 * Responsibility boundary: string/record helpers with no corpus-domain or
 * filesystem knowledge. Safe on malformed or missing input values.
 */

export type LineEnding = "CRLF" | "LF" | "MIXED";

/** Split text into lines, tolerating non-string input. */
export function splitLines(raw: string): string[] {
  if (typeof raw !== "string") return [];
  return raw.split(/\r?\n/);
}

/** Detect the physical line-ending style of a raw file. */
export function detectLineEnding(raw: string): LineEnding {
  if (typeof raw !== "string" || raw.length === 0) return "LF";
  const crlf = (raw.match(/\r\n/g) ?? []).length;
  const total = (raw.match(/\r?\n/g) ?? []).length;
  if (crlf === 0) return "LF";
  return crlf === total ? "CRLF" : "MIXED";
}

/** Trim a possibly absent line without throwing. */
export function trimLine(line: string | undefined): string {
  return typeof line === "string" ? line.trim() : "";
}

/** Increment a count bucket in a frequency table. */
export function countInto(table: Record<string, number>, key: string): void {
  const normalized = typeof key === "string" ? key : String(key);
  table[normalized] = (table[normalized] ?? 0) + 1;
}

/** Build a frequency table from string values. */
export function frequencyOf(values: Iterable<string>): Record<string, number> {
  const table: Record<string, number> = {};
  for (const value of values) countInto(table, value);
  return table;
}

/** Sort frequency entries by descending count, then ascending key. */
export function sortCountEntries(table: Record<string, number>): [string, number][] {
  return Object.entries(table).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
}

/** Format a frequency table as "key=value, ..." sorted by descending count. */
export function formatCounts(table: Record<string, number>): string {
  const parts = sortCountEntries(table).map(([key, count]) => `${key || "<empty>"}=${count}`);
  return parts.length ? parts.join(", ") : "<none>";
}
