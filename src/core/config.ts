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

export type ConfigKey = (typeof CONFIG_KEYS)[number];

/** Inclusive numeric ranges for numeric configuration keys. */
export const CONFIG_RANGES = LIMIT_BOUNDS;

/** Canonical default values. */
export const DEFAULT_CONFIG: Readonly<ToolConfig> = Object.freeze({
  command: "inventory",
  root: ".",
  help: false,
  diagnosticDetailLimit: DEFAULT_LIMITS.diagnosticDetailLimit,
  maxFileBytes: DEFAULT_LIMITS.maxFileBytes,
  maxDocuments: DEFAULT_LIMITS.maxDocuments,
});

/** Legacy/ad-hoc key spellings mapped to their canonical replacement. */
export const LEGACY_CONFIG_KEYS: Readonly<Record<string, ConfigKey>> = Object.freeze({
  dir: "root",
  corpusRoot: "root",
  detailLimit: "diagnosticDetailLimit",
  diagnosticsLimit: "diagnosticDetailLimit",
  maxBytes: "maxFileBytes",
  maxFiles: "maxDocuments",
  verbose: "help",
});

/** Allowed CLI command names. */
export const COMMANDS: readonly Command[] = ["inventory", "validate", "report"];

/** Error raised when configuration violates the declared contract. */
export class ConfigError extends BoundaryError {
  readonly key: string;
  readonly code: string;

  constructor(key: string, expected: string, received: unknown, code = "INVALID_CONFIG") {
    super(`config.${key}`, expected, received);
    this.name = "ConfigError";
    this.key = key;
    this.code = code;
  }
}

/** Return true when a key belongs to the canonical configuration contract. */
export function isConfigKey(key: string): key is ConfigKey {
  return (CONFIG_KEYS as readonly string[]).includes(key);
}
