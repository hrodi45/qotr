/**
 * Boundary validation and error-formatting helpers.
 *
 * Responsibility boundary: pure input guards and message extraction; no I/O,
 * no domain-specific error policy. Every guard throws an Error describing the
 * offending parameter, expected type/range and received value so that invalid
 * input is never silently coerced or swallowed.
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

/** Convert an unknown thrown value into a stable human-readable message. */
export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
