/**
 * Minimal logger. Writes to stderr only: on the stdio transport stdout is
 * reserved for JSON-RPC messages, so nothing else may ever be printed there.
 */

import { config } from "./config.js";

const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
} as const;
type Level = Exclude<keyof typeof LEVELS, "silent">;

const threshold = LEVELS[config.logLevel as keyof typeof LEVELS] ?? LEVELS.info;

function write(
  level: Level,
  message: string,
  meta?: Record<string, unknown>,
): void {
  if (LEVELS[level] < threshold) return;
  const suffix =
    meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
  process.stderr.write(
    `${new Date().toISOString()} [${level}] ${message}${suffix}\n`,
  );
}

export const log = {
  debug: (message: string, meta?: Record<string, unknown>) =>
    write("debug", message, meta),
  info: (message: string, meta?: Record<string, unknown>) =>
    write("info", message, meta),
  warn: (message: string, meta?: Record<string, unknown>) =>
    write("warn", message, meta),
  error: (message: string, meta?: Record<string, unknown>) =>
    write("error", message, meta),
};
