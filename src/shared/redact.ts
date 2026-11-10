/**
 * Sensitive-field redaction for diagnostics, logs and error context.
 *
 * Responsibility boundary: pure string/record sanitization; no I/O and no
 * corpus-domain knowledge. Applied before any diagnostic or error text is
 * emitted to stderr, stdout or a diagnostic record.
 */

/** Replacement marker for any redacted secret. */
export const REDACTED = "[REDACTED]";

/** Maximum length of a single context string before truncation. */
export const MAX_CONTEXT_STRING_LENGTH = 512;

/** Maximum nesting depth when sanitizing structured context objects. */
export const MAX_CONTEXT_DEPTH = 4;

/** Match keys that are commonly used to carry credentials or secrets. */
const SENSITIVE_KEY_PATTERN =
  /(?:pass(?:word|wd)?|pwd|secret|token|api[-_]?key|access[-_]?key|private[-_]?key|auth(?:orization)?|cookie|credential|session|signature|sig|bearer|client[-_]?secret|otp|pin)/i;
