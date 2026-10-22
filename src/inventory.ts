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

export * from "./core/inventory.ts";
export { createNodeFs } from "./adapters/nodeFs.ts";

/** Scan a directory with an optional filesystem port (defaults to Node fs). */
export function scanCorpus(root: string, fs: CorpusFs = createNodeFs()): CorpusInventory {
  return scanCorpusCore(root, fs);
}
