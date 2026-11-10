/**
 * Unified error types, error codes, exception wrapping and safe formatting.
 *
 * Responsibility boundary: pure error construction/formatting and input guards;
 * no I/O, no domain-specific scanning policy. Every low-level exception is
 * wrapped at a module boundary into a QotrError carrying an operation name,
 * stable error code and redacted context so that logs never leak secrets.
 */

import { redactContext, redactText, REDACTED, truncateText } from "./redact.ts";

/** Stable machine-readable codes carried by QotrError instances. */
export type ErrorCode =
  | "INVALID_INPUT"
  | "INVALID_CONFIG"
  | "UNKNOWN_CONFIG_KEY"
  | "INVALID_CONFIG_TYPE"
  | "CONFIG_OUT_OF_RANGE"
  | "INVALID_CLI_ARGUMENT"
  | "FS_READ_ERROR"
  | "FS_ERROR"
  | "CORPUS_LIMIT_EXCEEDED"
  | "CORPUS_EMPTY"
  | "PARSE_ERROR"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR";

/** Coarse category used for reporting and exit-code decisions. */
export type ErrorCategory =
  | "input"
  | "config"
  | "cli"
  | "io"
  | "limit"
  | "validation"
  | "internal";

/** Default category for each error code. */
export const ERROR_CATEGORIES: Readonly<Record<ErrorCode, ErrorCategory>> = Object.freeze({
  INVALID_INPUT: "input",
  INVALID_CONFIG: "config",
  UNKNOWN_CONFIG_KEY: "config",
  INVALID_CONFIG_TYPE: "config",
  CONFIG_OUT_OF_RANGE: "config",
  INVALID_CLI_ARGUMENT: "cli",
  FS_READ_ERROR: "io",
  FS_ERROR: "io",
  CORPUS_LIMIT_EXCEEDED: "limit",
  CORPUS_EMPTY: "validation",
  PARSE_ERROR: "validation",
  VALIDATION_ERROR: "validation",
  INTERNAL_ERROR: "internal",
});

/** Options accepted when constructing a QotrError. */
export interface QotrErrorOptions {
  /** Original exception preserved for programmatic inspection. */
  cause?: unknown;
  /** Explicit category override. */
  category?: ErrorCategory;
  /** Structured operational context; sensitive keys and values are redacted. */
  context?: Record<string, unknown>;
}

/** Unified diagnostic error with a stable code, operation and redacted context. */
export class QotrError extends Error {
  readonly code: ErrorCode;
  readonly operation: string;
  readonly category: ErrorCategory;
  readonly context: Record<string, unknown>;
  declare readonly cause?: unknown;

  constructor(
    code: ErrorCode,
    operation: string,
    message: string,
    options: QotrErrorOptions = {},
  ) {
    super(truncateText(redactText(message)), options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "QotrError";
    this.code = code;
    this.operation = redactText(operation);
    this.category = options.category ?? ERROR_CATEGORIES[code];
    this.context = redactContext(options.context);
  }

  /** Render a single redacted diagnostic line suitable for stderr/log files. */
  format(): string {
    return formatQotrError(this);
  }

  /** Return a JSON-safe, redacted representation of the error. */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      category: this.category,
      operation: this.operation,
      message: this.message,
      context: this.context,
    };
  }
}

/** Return true when an unknown value is a QotrError. */
export function isQotrError(value: unknown): value is QotrError {
  return value instanceof QotrError;
}

/** Return true when a code belongs to the declared error-code catalog. */
export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && value in ERROR_CATEGORIES;
}

/** Map an underlying exception (including Node fs errors) to an ErrorCode. */
export function errorCodeOf(error: unknown): ErrorCode {
  if (isQotrError(error)) return error.code;
  if (error instanceof RangeError) return "CORPUS_LIMIT_EXCEEDED";
  if (error instanceof TypeError) return "INVALID_CONFIG_TYPE";
  if (typeof error === "object" && error !== null && "code" in error) {
    const native = String((error as { code?: unknown }).code ?? "");
    if (/^E(?:ACCES|ENOENT|EPERM|EISDIR|ENOTDIR|EMFILE|ENFILE|EIO|ELOOP|ENAMETOOLONG|EBUSY)$/.test(native)) {
      return "FS_READ_ERROR";
    }
  }
  return "INTERNAL_ERROR";
}

/** Wrap an arbitrary thrown value with operation context without losing its code. */
export function wrapError(
  error: unknown,
  operation: string,
  options: { code?: ErrorCode; context?: Record<string, unknown> } = {},
): QotrError {
  if (isQotrError(error)) {
    return new QotrError(options.code ?? error.code, operation, error.message, {
      cause: error,
      category: error.category,
      context: { ...error.context, ...(options.context ?? {}) },
    });
  }
  const code = options.code ?? errorCodeOf(error);
  const rawMessage = toErrorMessage(error);
  const message = rawMessage
    ? `${operation} failed: ${rawMessage}`
    : `${operation} failed`;
  const context: Record<string, unknown> = { ...(options.context ?? {}) };
  if (typeof error === "object" && error !== null && "code" in error) {
    context.fsCode = String((error as { code?: unknown }).code);
  }
  return new QotrError(code, operation, message, { cause: error, context });
}

/** Format a QotrError into one redacted, human-readable line. */
export function formatQotrError(error: QotrError): string {
  const parts = [`[${error.code}] ${error.operation}: ${error.message}`];
  const contextKeys = Object.keys(error.context);
  if (contextKeys.length) {
    parts.push(`context=${JSON.stringify(error.context)}`);
  }
  const cause = error.cause;
  if (cause !== undefined && cause !== error) {
    const causeMessage = redactText(cause instanceof Error ? toErrorMessage(cause) : String(cause));
    parts.push(`caused by: ${causeMessage}`);
  }
  return parts.join(" | ").replace(/\s*\|\s*\|/g, " | ");
}

/** Format any unknown thrown value as a redacted single-line diagnostic string. */
export function formatError(error: unknown, operation?: string): string {
  const wrapped = operation
    ? wrapError(error, operation)
    : isQotrError(error) ? error : wrapError(error, "operation");
  return formatQotrError(wrapped);
}

/** Format a redacted log line with an explicit level and optional context. */
export function formatLogLine(
  level: "info" | "warn" | "error",
  message: string,
  context: Record<string, unknown> = {},
): string {
  const safeMessage = redactText(message);
  const keys = Object.keys(context);
  return keys.length
    ? `[${level.toUpperCase()}] ${safeMessage} | ${JSON.stringify(redactContext(context))}`
    : `[${level.toUpperCase()}] ${safeMessage}`;
}

/** Error raised when an input violates a module's declared contract. */
export class BoundaryError extends QotrError {
  readonly parameter: string;
  readonly expected: string;
  readonly received: unknown;

  constructor(parameter: string, expected: string, received: unknown) {
    const safeReceived = redactText(formatValue(received));
    super("INVALID_INPUT", "validateInput", `${parameter} ${expected} (received: ${safeReceived})`, {
      context: { parameter, expected, received: safeReceived },
    });
    this.name = "BoundaryError";
    this.parameter = parameter;
    this.expected = expected;
    this.received = received;
  }
}

/** Type guard for non-blank strings. */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Require a non-blank string or fail with a descriptive TypeError. */
export function requireNonEmptyString(value: unknown, label: string): string {
  if (!isNonEmptyString(value)) {
    throw new TypeError(`${label} must be a non-empty string`);
  }
  return value;
}

/** Require any string (including empty) or fail with a descriptive error. */
export function requireString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new BoundaryError(label, "must be a string", value);
  }
  return value;
}

/** Require a finite integer within the inclusive [min, max] range. */
export function requireIntegerInRange(
  value: unknown,
  label: string,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new BoundaryError(label, `must be an integer between ${min} and ${max}`, value);
  }
  if (value < min || value > max) {
    throw new BoundaryError(label, `must be an integer between ${min} and ${max}`, value);
  }
  return value;
}

/** Require a primitive boolean. */
export function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new BoundaryError(label, "must be a boolean", value);
  }
  return value;
}

/** Require one of a fixed set of string literals. */
export function requireOneOf<T extends string>(
  value: unknown,
  label: string,
  allowed: readonly T[],
): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new BoundaryError(label, `must be one of: ${allowed.join(", ")}`, value);
  }
  return value as T;
}

/** Require a non-null, non-array object. */
export function requireObject(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new BoundaryError(label, "must be an object", value);
  }
  return value as Record<string, unknown>;
}

/** Require a callable function value. */
export function requireFunction(value: unknown, label: string): (...args: never[]) => unknown {
  if (typeof value !== "function") {
    throw new BoundaryError(label, "must be a function", value);
  }
  return value as (...args: never[]) => unknown;
}

/** Convert an unknown thrown value into a stable, redacted human-readable message. */
export function toErrorMessage(error: unknown): string {
  if (error instanceof QotrError) return error.format();
  return redactText(error instanceof Error ? error.message : String(error));
}

/** Sentinel used when a secret value must never be echoed. */
export const SECRET_PLACEHOLDER = REDACTED;

function formatValue(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "bigint" || typeof value === "symbol" || typeof value === "function") {
    return String(value);
  }
  if (value === undefined) return "undefined";
  if (value === null) return "null";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}
