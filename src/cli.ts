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
