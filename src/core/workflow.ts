/**
 * Pure command orchestration shared by the CLI and programmatic callers.
 *
 * Responsibility boundary: compose scanCorpus + validateCorpus + formatters
 * into a deterministic result. Receives a filesystem port; performs no I/O.
 */

import { CONFIG_KEYS, resolveConfig } from "./config.ts";
import { formatInventory, scanCorpus } from "./inventory.ts";
import { formatDiagnostics, groupDiagnostics, validateCorpus } from "./validate.ts";
import { formatCounts } from "../shared/text.ts";
import { toErrorMessage } from "../shared/errors.ts";
import type { CorpusFs } from "../shared/contracts.ts";
import type { Command, ConfigInput, ToolConfig } from "./config.ts";

export type { Command, ToolConfig };
export type CliOptions = ToolConfig;
export type WorkflowConfigInput = ConfigInput;

export interface WorkflowResult {
  /** Lines to write to stdout. */
  lines: string[];
  /** 0 when validation passes, 1 for diagnostics, 2 for operational errors. */
  exitCode: number;
  /** Error message for stderr when exitCode is 2. */
  error?: string;
}

export const USAGE = [
  "Usage: node --experimental-strip-types src/cli.ts <command> [root]",
  "",
  "Commands:",
  "  inventory  Print aggregated corpus structure and distributions",
  "  validate   Check structural invariants and print diagnostics",
  "  report     Print inventory plus grouped validation diagnostics",
  "",
  "Options:",
  "  --help, -h                       Show this help text",
  "  --diagnostic-detail-limit <n>    Max diagnostics printed (1-1000, default 50)",
  "  --max-file-bytes <n>             Max bytes per document (1-16777216, default 2097152)",
  "  --max-documents <n>              Max documents per scan (1-100000, default 5000)",
  "",
  "Configuration keys: " + CONFIG_KEYS.join(", "),
  "Defaults: command=inventory, root=current working directory, help=false.",
].join("\n");

/** Execute a parsed command against the given filesystem port. */
export function executeCommand(
  options: WorkflowConfigInput,
  fs: CorpusFs,
): WorkflowResult {
  let config: ToolConfig;
  try {
    config = resolveConfig(options);
  } catch (error) {
    return { lines: [], exitCode: 2, error: `Error: ${toErrorMessage(error)}` };
  }
  if (config.help) {
    return { lines: [USAGE], exitCode: 0 };
  }
  try {
    const inventory = scanCorpus(config.root, fs, {
      maxFileBytes: config.maxFileBytes,
      maxDocuments: config.maxDocuments,
    });
    const validation = validateCorpus(inventory.documents);
    const lines: string[] = [];

    if (config.command === "inventory") {
      lines.push(formatInventory(inventory));
    } else if (config.command === "validate") {
      lines.push(formatDiagnostics(validation, config.diagnosticDetailLimit));
    } else {
      lines.push(formatInventory(inventory));
      lines.push("");
      lines.push(`Diagnostic codes: ${formatCounts(groupDiagnostics(validation))}`);
      lines.push(formatDiagnostics(validation, config.diagnosticDetailLimit));
    }
    return { lines, exitCode: validation.length === 0 ? 0 : 1 };
  } catch (error) {
    return { lines: [], exitCode: 2, error: `Error: ${toErrorMessage(error)}` };
  }
}
