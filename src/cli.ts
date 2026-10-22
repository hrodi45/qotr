#!/usr/bin/env node
/**
 * Backwards-compatible wrapper for the CLI entry point.
 *
 * The implementation lives in ./adapters/cli.ts; executing either path
 * produces identical behavior.
 */

export * from "./adapters/cli.ts";
