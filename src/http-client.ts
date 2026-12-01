/**
 * Shared HTTP client for Skolverket's APIs: native fetch with timeout,
 * retry with backoff, a small in-memory cache and a concurrency limit.
 */

import { config } from "./config.js";
import { log } from "./logger.js";

export type QueryValue =
  string | number | boolean | readonly string[] | undefined | null;

export interface RequestOptions {
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  /** JSON body; switches the request to POST. */
  body?: unknown;
  /** Override the default cache lifetime. 0 disables caching for the call. */
  cacheTtlMs?: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number | undefined,
    readonly url: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const MAX_CACHE_ENTRIES = 300;
const cache = new Map<string, { expires: number; value: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();

let active = 0;
const waiting: Array<() => void> = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= config.maxConcurrent) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  active++;
  try {
    return await task();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

export function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, QueryValue>,
): string {
  const target = new URL(baseUrl + path);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) target.searchParams.append(key, String(item));
    } else {
      target.searchParams.set(key, String(value));
    }
  }
  return target.toString();
}

/** Pulls a human-readable message out of the three APIs' differing error bodies. */
function describeError(status: number, bodyText: string): string {
  let detail = bodyText.trim().slice(0, 300);
  try {
    const parsed = JSON.parse(bodyText) as Record<string, unknown>;
    const candidate =
      parsed.detail ?? parsed.message ?? parsed.Message ?? parsed.title;
    if (typeof candidate === "string" && candidate.trim())
      detail = candidate.trim();
    else if (typeof parsed.status === "string") detail = parsed.status;
  } catch {
    // Not JSON: keep the raw excerpt.
  }
  if (status === 404)
    return `Hittades inte (404)${detail ? `: ${detail}` : ""}`;
  if (status === 400)
    return `Ogiltig förfrågan (400)${detail ? `: ${detail}` : ""}`;
  if (status === 429)
    return "Skolverkets API begränsar antalet anrop just nu (429). Försök igen om en stund.";
  if (status >= 500)
    return `Skolverkets API svarade med ett serverfel (${status}). Försök igen senare.`;
  return `Skolverkets API svarade ${status}${detail ? `: ${detail}` : ""}`;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson(
  url: string,
  options: RequestOptions,
): Promise<unknown> {
  const isPost = options.body !== undefined;
  let lastError: ApiError | undefined;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    if (attempt > 0) await sleep(config.retryDelayMs * 2 ** (attempt - 1));

    let response: Response;
    try {
      response = await fetch(url, {
        method: isPost ? "POST" : "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": config.userAgent,
          ...(isPost ? { "Content-Type": "application/json" } : {}),
          ...options.headers,
        },
        body: isPost ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(config.timeoutMs),
      });
    } catch (cause) {
      const timedOut = cause instanceof Error && cause.name === "TimeoutError";
      lastError = new ApiError(
        timedOut
          ? `Skolverkets API svarade inte inom ${config.timeoutMs} ms.`
          : `Kunde inte nå Skolverkets API (${cause instanceof Error ? cause.message : String(cause)}).`,
        undefined,
        url,
      );
      log.warn("request failed", { url, attempt, error: lastError.message });
      continue;
    }

    const text = await response.text();
    if (response.ok) {
      if (!text.trim()) return null;
      try {
        return JSON.parse(text);
      } catch {
        throw new ApiError(
          "Skolverkets API returnerade ett svar som inte är giltig JSON.",
          response.status,
          url,
        );
      }
    }

    lastError = new ApiError(
      describeError(response.status, text),
      response.status,
      url,
    );
    const retryable = response.status === 429 || response.status >= 500;
    log.warn("request rejected", { url, status: response.status, attempt });
    if (!retryable) break;
  }

  throw (
    lastError ??
    new ApiError("Okänt fel vid anrop till Skolverkets API.", undefined, url)
  );
}

export async function requestJson<T = unknown>(
  baseUrl: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = buildUrl(baseUrl, path, options.query);
  const ttl = options.cacheTtlMs ?? config.cacheTtlMs;
  const cacheable = config.cacheEnabled && ttl > 0;
  const key = `${url}|${options.headers?.Accept ?? ""}|${options.body === undefined ? "" : JSON.stringify(options.body)}`;

  if (cacheable) {
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.value as T;
    if (hit) cache.delete(key);
  }

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = withSlot(() => fetchJson(url, options))
    .then((value) => {
      if (cacheable) {
        if (cache.size >= MAX_CACHE_ENTRIES)
          cache.delete(cache.keys().next().value as string);
        cache.set(key, { expires: Date.now() + ttl, value });
      }
      return value;
    })
    .finally(() => inFlight.delete(key));

  inFlight.set(key, promise);
  return promise as Promise<T>;
}

export function clearCache(): void {
  cache.clear();
}
