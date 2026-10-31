#!/usr/bin/env node
/**
 * CLI entry point for corpus inventory, validation and reporting.
 *
 * Responsibility boundary: argument parsing + stdout/stderr + exit codes only.
 * Canonical configuration keys, defaults and numeric ranges live in core/config.ts.
 * Domain logic lives in core/; filesystem and console side effects live in adapters/.
 */

import { resolve } from "node:path";
import {
  COMMANDS,
  DEFAULT_CONFIG,
  LEGACY_CONFIG_KEYS,
  parseConfigInteger,
  resolveConfig,
} from "../core/config.ts";
import { executeCommand, USAGE } from "../core/workflow.ts";
import type { ToolConfig } from "../core/config.ts";
import { createNodeFs } from "./nodeFs.ts";
import { createConsoleIo } from "./consoleIo.ts";
import type { CorpusFs, CliIo } from "../shared/contracts.ts";
import { requireObject, toErrorMessage } from "../shared/errors.ts";

export type { Command } from "../core/config.ts";
export type CliOptions = ToolConfig;
export { USAGE };

/** CLI flag -> canonical configuration key mapping. */
const FLAG_TO_CONFIG_KEY: Readonly<Record<string, "diagnosticDetailLimit" | "maxFileBytes" | "maxDocuments">> =
  Object.freeze({
    "--diagnostic-detail-limit": "diagnosticDetailLimit",
    "--max-file-bytes": "maxFileBytes",
    "--max-documents": "maxDocuments",
  });

/** Parse CLI arguments with explicit validation of commands, flags and values. */
export function parseArgs(argv: readonly string[]): CliOptions {
  const args = (argv ?? []).filter((arg) => arg !== "--experimental-strip-types");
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

/** Run a parsed command and return its exit code. */
export function run(
  options: CliOptions,
  fs: CorpusFs = createNodeFs(),
  ioOrOut: CliIo | ((message: string) => void) = createConsoleIo(),
  err?: (message: string) => void,
): number {
  const io: CliIo = typeof ioOrOut === "function"
    ? createConsoleIo(ioOrOut, err ?? console.error)
    : ioOrOut;
  const result = executeCommand(options, fs);
  for (const line of result.lines) io.out(line);
  if (result.error) io.err(result.error);
  return result.exitCode;
}

// Execute only when invoked directly as the entry point (new or legacy path).
const entry = process.argv[1]?.replace(/\\/g, "/") ?? "";
const isDirectRun = entry.endsWith("/src/cli.ts") || entry.endsWith("/src/adapters/cli.ts");
if (isDirectRun) {
  try {
    process.exitCode = run(parseArgs(process.argv.slice(2)));
  } catch (error) {
    console.error(toErrorMessage(error));
    process.exitCode = 2;
  }
}
