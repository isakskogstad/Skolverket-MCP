/**
 * Shared building blocks for tool definitions.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { errorResult, jsonResult } from "../format.js";

interface ToolSpec<Shape extends z.ZodRawShape> {
  /** Short human-readable name shown in client UIs. */
  title: string;
  /** What the tool does and when to use it. Written for the model. */
  description: string;
  input: Shape;
  /** Shown when the JSON result has to be truncated. */
  truncationHint?: string;
}

/**
 * Registers a read-only tool. The handler returns plain data, which is
 * serialised to JSON; thrown errors are reported as `isError` results so the
 * model can read the message and correct its call.
 */
export function defineTool<Shape extends z.ZodRawShape>(
  server: McpServer,
  name: string,
  spec: ToolSpec<Shape>,
  handler: (args: z.infer<z.ZodObject<Shape>>) => Promise<unknown>,
): void {
  server.registerTool(
    name,
    {
      title: spec.title,
      description: spec.description,
      inputSchema: spec.input,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    (async (args: z.infer<z.ZodObject<Shape>>) => {
      try {
        return jsonResult(await handler(args), spec.truncationHint);
      } catch (error) {
        return errorResult(error, `Fel i ${name}`);
      }
    }) as never,
  );
}

export const limitParam = z.coerce
  .number()
  .int()
  .min(1)
  .max(200)
  .default(50)
  .describe("Max antal poster i svaret (1–200, standard 50).");

export const offsetParam = z.coerce
  .number()
  .int()
  .min(0)
  .default(0)
  .describe(
    "Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra.",
  );

export const pageParam = z.coerce
  .number()
  .int()
  .min(0)
  .default(0)
  .describe("Sidnummer, 0-indexerat.");

export const sizeParam = z.coerce
  .number()
  .int()
  .min(1)
  .max(100)
  .default(20)
  .describe("Antal träffar per sida (1–100, standard 20).");

export const dateParam = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ange datum som ÅÅÅÅ-MM-DD")
  .optional();

export const schoolUnitCodeParam = z
  .string()
  .regex(/^\d{8}$/, "Skolenhetskoden består av exakt 8 siffror")
  .describe(
    'Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units.',
  );
