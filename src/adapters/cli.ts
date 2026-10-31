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
  if (!Array.isArray(argv)) {
    throw new TypeError("argv must be an array of strings");
  }
  const args = argv.filter((arg) => arg !== "--experimental-strip-types");
  for (const arg of args) {
    if (typeof arg !== "string") {
      throw new TypeError("CLI arguments must be strings");
    }
  }

  const config: Record<string, unknown> = { ...DEFAULT_CONFIG };
  const positional: string[] = [];
  let help = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--help" || arg === "-h") {
      help = true;
      continue;
    }
    const key = FLAG_TO_CONFIG_KEY[arg];
    if (key) {
      const raw = args[i + 1];
      if (raw === undefined || raw.startsWith("-")) {
        throw new Error(`Missing value for ${arg}\n${USAGE}`);
      }
      config[key] = parseConfigInteger(key, raw);
      i++;
      continue;
    }
    if (arg.startsWith("--")) {
      const [flagName] = arg.split("=");
      const canonical = LEGACY_CONFIG_KEYS[flagName ?? ""];
      const hint = canonical
        ? ` Did you mean --${canonical.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}?`
        : "";
      throw new Error(`Unknown option: ${arg}${hint}\n${USAGE}`);
    }
    if (arg.startsWith("-") && arg !== "." && arg !== "..") {
      throw new Error(`Unknown option: ${arg}\n${USAGE}`);
    }
    positional.push(arg);
  }

  if (help) {
    return resolveConfig({ ...config, help: true });
  }

  const [command, ...rest] = positional;
  if (!command || !(COMMANDS as readonly string[]).includes(command)) {
    throw new Error(`Unknown command: ${command ?? "<none>"}\n${USAGE}`);
  }
  if (rest.length > 1) {
    throw new Error(`Too many arguments: ${rest.join(" ")}\n${USAGE}`);
  }

  const root = rest[0] !== undefined ? resolve(rest[0]) : DEFAULT_CONFIG.root;
  return resolveConfig({ ...config, command, root, help: false });
}

/** Run a parsed command and return its exit code. */
export function run(
  options: CliOptions,
  fs: CorpusFs = createNodeFs(),
  ioOrOut: CliIo | ((message: string) => void) = createConsoleIo(),
  err?: (message: string) => void,
): number {
  requireObject(options, "options");
  requireObject(fs, "fs");
  const io: CliIo = typeof ioOrOut === "function"
    ? createConsoleIo(ioOrOut, err ?? console.error)
    : requireObject(ioOrOut, "io") as unknown as CliIo;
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
