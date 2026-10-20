/**
 * Backwards-compatible re-export of the core domain contracts.
 *
 * New code should import from ./core/types.ts and ./shared/contracts.ts.
 * Legacy imports of "./types.ts" continue to resolve unchanged.
 */

export * from "./core/types.ts";
export type { CorpusFs, CliIo } from "./shared/contracts.ts";
