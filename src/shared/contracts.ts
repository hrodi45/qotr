/**
 * Cross-layer ports shared by core rules and adapters.
 *
 * Responsibility boundary: structural contracts only; implementations live in
 * adapters/ and carry all external side effects.
 */

/** Minimal filesystem port for injecting test doubles. */
export interface CorpusFs {
  readdir(dir: string): string[];
  readFile(filePath: string): string;
  exists(filePath: string): boolean;
}

/** Minimal console port for CLI output injection. */
export interface CliIo {
  out(message: string): void;
  err(message: string): void;
}
