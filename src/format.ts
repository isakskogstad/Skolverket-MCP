/**
 * Helpers that turn raw API payloads into compact, LLM-friendly tool results.
 */

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { config } from "./config.js";
import { ApiError } from "./http-client.js";
import { log } from "./logger.js";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  aring: "å",
  auml: "ä",
  ouml: "ö",
  Aring: "Å",
  Auml: "Ä",
  Ouml: "Ö",
  eacute: "é",
};

const HTML_TAG = /<\/?[a-z][a-z0-9]*(\s[^<>]*)?>/i;

/** Converts the HTML fragments used in syllabus texts to plain text with light Markdown. */
export function htmlToText(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*h[1-6][^>]*>/gi, "\n\n## ")
    .replace(/<\s*li[^>]*>/gi, "\n- ")
    .replace(/<\s*\/\s*(p|div|h[1-6]|ul|ol|table|tr)\s*>/gi, "\n\n")
    .replace(/<\s*\/\s*t[dh]\s*>/gi, " | ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name] ?? match)
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Recursively drops noise (HAL links, nulls) and converts HTML strings to text.
 */
export function clean(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string")
    return HTML_TAG.test(value) ? htmlToText(value) : value;
  if (Array.isArray(value))
    return value.map(clean).filter((item) => item !== undefined);
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (key === "_links" || key === "links") continue;
      const cleaned = clean(item);
      if (cleaned !== undefined) out[key] = cleaned;
    }
    return out;
  }
  return value;
}

/** Case- and diacritic-insensitive folding, so "malmo" finds "Malmö". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** True when every whitespace-separated term in `query` occurs in at least one of `fields`. */
export function matches(
  query: string | undefined,
  ...fields: Array<string | undefined | null>
): boolean {
  if (!query?.trim()) return true;
  const haystack = fold(fields.filter(Boolean).join(" \u0000 "));
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
}

export interface Page<T> {
  total: number;
  offset: number;
  returned: number;
  hasMore: boolean;
  nextOffset?: number;
  items: T[];
}

export function paginate<T>(
  items: readonly T[],
  offset = 0,
  limit = 50,
): Page<T> {
  const slice = items.slice(offset, offset + limit);
  const end = offset + slice.length;
  const hasMore = end < items.length;
  return {
    total: items.length,
    offset,
    returned: slice.length,
    hasMore,
    ...(hasMore ? { nextOffset: end } : {}),
    items: slice,
  };
}

export function textResult(text: string): CallToolResult {
  return { content: [{ type: "text", text }] };
}

/** Serialises data as JSON, truncating oversized payloads with an explicit notice. */
export function jsonResult(data: unknown, hint?: string): CallToolResult {
  const text = JSON.stringify(data, null, 1) ?? "null";
  if (text.length <= config.maxResponseChars) return textResult(text);

  const notice =
    `\n\n[SVARET ÄR AVKORTAT: ${text.length} tecken, visar de första ${config.maxResponseChars}. ` +
    `${hint ?? "Begränsa sökningen med filter eller hämta färre poster åt gången (limit/offset eller page/size)."}]`;
  return textResult(text.slice(0, config.maxResponseChars) + notice);
}

export function errorResult(error: unknown, context: string): CallToolResult {
  const message = error instanceof Error ? error.message : String(error);
  if (!(error instanceof ApiError))
    log.error("tool failed", { context, error: message });
  return {
    content: [{ type: "text", text: `${context}: ${message}` }],
    isError: true,
  };
}

/** Wraps a tool handler so that thrown errors become `isError` results instead of protocol errors. */
export function guarded<A>(
  context: string,
  handler: (args: A) => Promise<CallToolResult>,
) {
  return async (args: A): Promise<CallToolResult> => {
    try {
      return await handler(args);
    } catch (error) {
      return errorResult(error, context);
    }
  };
}
