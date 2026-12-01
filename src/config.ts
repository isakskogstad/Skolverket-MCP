/**
 * Runtime configuration, read once from environment variables.
 * Every setting has a default that works against Skolverket's public APIs.
 */

import { createRequire } from "node:module";

const pkg = createRequire(import.meta.url)("../package.json") as {
  name: string;
  version: string;
};

export const SERVER_NAME = pkg.name;
export const SERVER_VERSION = pkg.version;

function int(name: string, fallback: number, min = 0): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= min ? parsed : fallback;
}

function bool(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  return raw === "true" || raw === "1";
}

function url(name: string, fallback: string): string {
  return (process.env[name]?.trim() || fallback).replace(/\/+$/, "");
}

export const config = {
  syllabusBaseUrl: url(
    "SKOLVERKET_SYLLABUS_API_URL",
    "https://api.skolverket.se/syllabus",
  ),
  schoolRegistryBaseUrl: url(
    "SKOLVERKET_SCHOOL_UNITS_API_URL",
    "https://api.skolverket.se/skolenhetsregistret",
  ),
  plannedEducationsBaseUrl: url(
    "SKOLVERKET_PLANNED_EDUCATION_API_URL",
    "https://api.skolverket.se/planned-educations",
  ),

  timeoutMs: int("SKOLVERKET_API_TIMEOUT_MS", 30_000, 1),
  maxRetries: int("SKOLVERKET_MAX_RETRIES", 2),
  retryDelayMs: int("SKOLVERKET_RETRY_DELAY_MS", 500),
  maxConcurrent: int("SKOLVERKET_CONCURRENCY", 5, 1),

  cacheEnabled: bool("SKOLVERKET_ENABLE_CACHE", true),
  /** Default lifetime for cached GET responses. */
  cacheTtlMs: int("SKOLVERKET_CACHE_TTL_MS", 10 * 60_000),

  /** Upper bound on the text returned by a single tool call. */
  maxResponseChars: int("SKOLVERKET_MAX_RESPONSE_CHARS", 60_000, 1_000),

  logLevel: (process.env.LOG_LEVEL || "info").toLowerCase(),
  userAgent: `${SERVER_NAME}/${SERVER_VERSION} (+https://github.com/isakskogstad/Skolverket-MCP)`,
};

export type Config = typeof config;
