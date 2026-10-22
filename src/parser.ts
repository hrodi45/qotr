/**
 * Backwards-compatible re-export of pure parsing routines.
 *
 * Moved to ./core/parser.ts; formatting/line helpers now live in
 * ./shared/text.ts. Re-exported here so existing imports keep working.
 */

export * from "./core/parser.ts";
export * from "./shared/text.ts";
