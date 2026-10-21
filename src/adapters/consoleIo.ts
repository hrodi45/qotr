/**
 * Node.js console adapter.
 *
 * Responsibility boundary: stdout/stderr side effects only; formatting and
 * control flow remain in core/ and the CLI adapter.
 */

import type { CliIo } from "../shared/contracts.ts";

/** Create a CliIo adapter backed by console.log / console.error. */
export function createConsoleIo(out: (message: string) => void = console.log, err: (message: string) => void = console.error): CliIo {
  return { out, err };
}
