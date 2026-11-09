/**
 * Unified error types, error codes, exception wrapping and safe formatting.
 *
 * Responsibility boundary: pure error construction/formatting and input guards;
 * no I/O, no domain-specific scanning policy. Every low-level exception is
 * wrapped at a module boundary into a QotrError carrying an operation name,
 * stable error code and redacted context so that logs never leak secrets.
 */

/** Error raised when an input violates a module's declared contract. */
export class BoundaryError extends Error {
  readonly code = "INVALID_INPUT";
  readonly parameter: string;
  readonly expected: string;
  readonly received: unknown;

  constructor(parameter: string, expected: string, received: unknown) {
    super(`${parameter} ${expected} (received: ${formatValue(received)})`);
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

/** Convert an unknown thrown value into a stable human-readable message. */
export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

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
