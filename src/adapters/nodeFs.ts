/**
 * Node.js filesystem adapter.
 *
 * Responsibility boundary: the only module that touches node:fs. All external
 * side effects are isolated here behind the CorpusFs port.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { CorpusFs } from "../shared/contracts.ts";

/** Create a filesystem adapter backed by Node's built-in fs module. */
export function createNodeFs(): CorpusFs {
  return {
    readdir: (dir) => readdirSync(dir),
    readFile: (file) => readFileSync(file, "utf8"),
    exists: (file) => existsSync(file),
  };
}
