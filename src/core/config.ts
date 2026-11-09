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
  QotrError,
  requireBoolean,
  requireIntegerInRange,
  requireNonEmptyString,
  requireOneOf,
} from "../shared/errors.ts";
import type { ErrorCode } from "../shared/errors.ts";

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
  override readonly code: ErrorCode;

  constructor(key: string, expected: string, received: unknown, code: ErrorCode = "INVALID_CONFIG") {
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

/** Coerce a CLI string value into a validated integer config value. */
export function parseConfigInteger(key: "diagnosticDetailLimit" | "maxFileBytes" | "maxDocuments", raw: string): number {
  const { min, max } = CONFIG_RANGES[key];
  if (!/^\d+$/.test(raw.trim())) {
    throw new ConfigError(key, `must be an integer between ${min} and ${max}`, raw, "INVALID_CONFIG_TYPE");
  }
  const parsed = Number(raw.trim());
  try {
    return requireIntegerInRange(parsed, `config.${key}`, min, max);
  } catch (error) {
    if (error instanceof BoundaryError) {
      throw new ConfigError(key, `must be an integer between ${min} and ${max}`, parsed, "CONFIG_OUT_OF_RANGE");
    }
    throw error;
  }
}

/** Validate and resolve a partial configuration against the canonical contract. */
export function resolveConfig(input?: ConfigInput): ToolConfig {
  if (input !== undefined && (input === null || typeof input !== "object" || Array.isArray(input))) {
    throw new ConfigError("<root>", "must be an object", input, "INVALID_CONFIG_TYPE");
  }
  const source = (input ?? {}) as Record<string, unknown>;

  for (const key of Object.keys(source)) {
    if (isConfigKey(key)) continue;
    const replacement = LEGACY_CONFIG_KEYS[key];
    const hint = replacement
      ? `; use canonical key "${replacement}" instead`
      : `; allowed keys: ${CONFIG_KEYS.join(", ")}`;
    throw new ConfigError(key, `is not a valid configuration key${hint}`, source[key], "UNKNOWN_CONFIG_KEY");
  }

  const command = source.command === undefined
    ? DEFAULT_CONFIG.command
    : requireCommand(source.command);

  const rootRaw = source.root === undefined ? DEFAULT_CONFIG.root : source.root;
  const root = requireNonEmptyString(rootRaw, "config.root");

  const help = source.help === undefined
    ? DEFAULT_CONFIG.help
    : requireBoolean(source.help, "config.help");

  const diagnosticDetailLimit = source.diagnosticDetailLimit === undefined
    ? DEFAULT_CONFIG.diagnosticDetailLimit
    : requireConfigInteger("diagnosticDetailLimit", source.diagnosticDetailLimit);

  const maxFileBytes = source.maxFileBytes === undefined
    ? DEFAULT_CONFIG.maxFileBytes
    : requireConfigInteger("maxFileBytes", source.maxFileBytes);

  const maxDocuments = source.maxDocuments === undefined
    ? DEFAULT_CONFIG.maxDocuments
    : requireConfigInteger("maxDocuments", source.maxDocuments);

  return {
    command,
    root,
    help,
    diagnosticDetailLimit,
    maxFileBytes,
    maxDocuments,
  };
}

/** Render a compact configuration summary for diagnostics and docs. */
export function formatConfig(config: ToolConfig): string {
  return CONFIG_KEYS.map((key) => `${key}=${String(config[key])}`).join(", ");
}

function requireCommand(value: unknown): Command {
  try {
    return requireOneOf(value, "config.command", COMMANDS);
  } catch (error) {
    if (error instanceof BoundaryError) {
      throw new ConfigError("command", error.expected, value, "INVALID_CONFIG_TYPE");
    }
    throw error;
  }
}

function requireConfigInteger(
  key: "diagnosticDetailLimit" | "maxFileBytes" | "maxDocuments",
  value: unknown,
): number {
  const { min, max } = CONFIG_RANGES[key];
  try {
    return requireIntegerInRange(value, `config.${key}`, min, max);
  } catch (error) {
    if (error instanceof BoundaryError) {
      throw new ConfigError(key, `must be an integer between ${min} and ${max}`, value, "CONFIG_OUT_OF_RANGE");
    }
    throw error;
  }
}
