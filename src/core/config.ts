/**
 * Canonical configuration contract for the qotr corpus toolkit.
 *
 * Responsibility boundary: pure configuration normalization and validation.
 * All modules and CLI flags use the key names and defaults declared here;
 * unknown keys, wrong types and out-of-range numbers are rejected with a
 * ConfigError instead of being coerced or ignored.
 */

import { DEFAULT_LIMITS, LIMIT_BOUNDS } from "./constants.ts";
import {
  BoundaryError,
  requireBoolean,
  requireIntegerInRange,
  requireNonEmptyString,
  requireOneOf,
} from "../shared/errors.ts";

export type Command = "inventory" | "validate" | "report";

/** Fully resolved, validated toolkit configuration. */
export interface ToolConfig {
  /** Command to execute. */
  command: Command;
  /** Corpus root directory (absolute path after normalization). */
  root: string;
  /** Print usage text instead of executing the command. */
  help: boolean;
  /** Maximum number of individual diagnostics printed by formatDiagnostics. */
  diagnosticDetailLimit: number;
  /** Maximum UTF-8 byte size allowed for a single corpus document. */
  maxFileBytes: number;
  /** Maximum number of corpus documents allowed in one scan. */
  maxDocuments: number;
}

/** Partial configuration accepted at module boundaries. */
export type ConfigInput = Partial<ToolConfig> & Record<string, unknown>;

/** Canonical configuration keys in declaration order. */
export const CONFIG_KEYS = [
  "command",
  "root",
  "help",
  "diagnosticDetailLimit",
  "maxFileBytes",
  "maxDocuments",
] as const satisfies readonly (keyof ToolConfig)[];
