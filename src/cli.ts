#!/usr/bin/env node
/**
 * CLI entry point for corpus inventory, validation and reporting.
 *
 * Responsibility boundary: argument parsing + stdout/stderr + exit codes only.
 * All domain logic resides in parser.ts, inventory.ts and validate.ts.
 */

import { resolve } from "node:path";
import { formatInventory, scanCorpus, createNodeFs } from "./inventory.ts";
import { formatDiagnostics, groupDiagnostics, validateCorpus } from "./validate.ts";
import { formatCounts } from "./inventory.ts";

export type Command = "inventory" | "validate" | "report";

export interface CliOptions {
  command: Command;
  root: string;
  help: boolean;
}

const USAGE = [
  "Usage: node --experimental-strip-types src/cli.ts <command> [root]",
  "",
  "Commands:",
  "  inventory  Print aggregated corpus structure and distributions",
  "  validate   Check structural invariants and print diagnostics",
  "  report     Print inventory plus grouped validation diagnostics",
  "",
  "Options:",
  "  --help, -h  Show this help text",
  "",
  "Defaults root to the current working directory.",
].join("\n");

/** Parse CLI arguments with explicit validation of unknown commands. */
export function parseArgs(argv: readonly string[]): CliOptions {
  const args = argv.filter((arg) => arg !== "--experimental-strip-types");
  if (args.includes("--help") || args.includes("-h")) {
    return { command: "inventory", root: process.cwd(), help: true };
  }
  const [command, ...rest] = args;
  if (command !== "inventory" && command !== "validate" && command !== "report") {
    throw new Error(`Unknown command: ${command ?? "<none>"}\n${USAGE}`);
  }
  if (rest.length > 1) {
    throw new Error(`Too many arguments: ${rest.join(" ")}\n${USAGE}`);
  }
  const rootArg = rest[0];
  if (rootArg?.startsWith("-")) {
    throw new Error(`Unknown option: ${rootArg}\n${USAGE}`);
  }
  return { command, root: resolve(rootArg ?? "."), help: false };
}
