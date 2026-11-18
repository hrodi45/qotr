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

/** Match sensitive query-string or key=value assignment suffixes. */
const SENSITIVE_ASSIGNMENT =
  /((?:[?&;\s]|^)(?:access[_-]?token|refresh[_-]?token|api[_-]?key|apikey|auth[_-]?token|authorization|client[_-]?secret|passwd|password|pwd|private[_-]?key|secret|session[_-]?id|token|sig|signature)\s*[:=]\s*)([^\s&;"',}]+)/gi;

/** Match URL userinfo credentials, e.g. https://user:pass@host. */
const URL_USERINFO = /([a-z][a-z0-9+.-]*:\/\/)([^/\s@]+)@/gi;

/** Match HTTP Authorization scheme values. */
const AUTH_SCHEME = /\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{6,}/gi;

/** Match common provider-specific access token prefixes. */
const PROVIDER_TOKEN =
  /\b(?:gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{16,})\b/g;

/** Match PEM-encoded private key blocks. */
const PEM_PRIVATE_KEY =
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g;

/** Return true when a record key names a sensitive field. */
export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

/** Truncate an already-redacted string to a bounded length for safe logging. */
export function truncateText(text: string, maxLength = MAX_CONTEXT_STRING_LENGTH): string {
  if (text.length <= maxLength) return text;
  const head = Math.max(0, maxLength - 16);
  return `${text.slice(0, head)}...[truncated ${text.length - head} chars]`;
}

/** Redact secrets embedded in free-form text such as error messages or paths. */
export function redactText(text: string): string {
  if (typeof text !== "string" || text.length === 0) return "";
  let result = text.replace(PEM_PRIVATE_KEY, REDACTED);
  result = result.replace(URL_USERINFO, (_match, scheme: string) => `${scheme}${REDACTED}@`);
  result = result.replace(SENSITIVE_ASSIGNMENT, (_match, prefix: string) => `${prefix}${REDACTED}`);
  result = result.replace(AUTH_SCHEME, (_match, scheme: string) => `${scheme} ${REDACTED}`);
  result = result.replace(PROVIDER_TOKEN, REDACTED);
  return result;
}

/** Sanitize one context value recursively, honoring sensitive keys and cycles. */
export function redactValue(
  value: unknown,
  options: { depth?: number; seen?: WeakSet<object> } = {},
): unknown {
  const depth = options.depth ?? 0;
  const seen = options.seen ?? new WeakSet<object>();

  if (value === null || value === undefined) return value;
  if (typeof value === "string") return truncateText(redactText(value));
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return value;
  }
  if (typeof value === "symbol" || typeof value === "function") return String(value);
  if (depth >= MAX_CONTEXT_DEPTH) return "[nested]";
  if (seen.has(value as object)) return "[circular]";
  seen.add(value as object);

  if (Array.isArray(value)) {
    return value.slice(0, 32).map((item) => redactValue(item, { depth: depth + 1, seen }));
  }
  const output: Record<string, unknown> = {};
  const keys = Object.keys(value as Record<string, unknown>).slice(0, 64);
  for (const key of keys) {
    const child = (value as Record<string, unknown>)[key];
    output[key] = isSensitiveKey(key)
      ? child === undefined || child === null
        ? child
        : REDACTED
      : redactValue(child, { depth: depth + 1, seen });
  }
  return output;
}

/** Sanitize a structured error-context record for logging. */
export function redactContext(context: Record<string, unknown> = {}): Record<string, unknown> {
  return redactValue(context, { depth: 0, seen: new WeakSet<object>() }) as Record<string, unknown>;
}
