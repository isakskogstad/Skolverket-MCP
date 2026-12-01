/**
 * Diagnostic tool: checks that the three upstream APIs answer.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SERVER_VERSION } from "../config.js";
import { plannedEducations } from "./planned-educations.js";
import { registry } from "./school-registry.js";
import { defineTool } from "./shared.js";
import { syllabus } from "./syllabus.js";

type Row = Record<string, any>;

async function probe(api: string, call: () => Promise<Row>) {
  const started = Date.now();
  try {
    const info = await call();
    const meta = (info?.metadata ?? info) as Row;
    return {
      api,
      ok: true,
      responseTimeMs: Date.now() - started,
      apiVersion: meta?.apiVersion,
      apiStatus: meta?.apiStatus,
      apiReleased: meta?.apiReleased ?? undefined,
    };
  } catch (error) {
    return {
      api,
      ok: false,
      responseTimeMs: Date.now() - started,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function registerHealthTool(server: McpServer): void {
  defineTool(
    server,
    "health_check",
    {
      title: "Kontrollera anslutningen",
      description:
        "Kontrollerar att Skolverkets tre API:er (Syllabus, Skolenhetsregistret, Planned Educations) svarar och visar deras version och svarstid. " +
        "Använd vid felsökning när andra verktyg ger oväntade fel.",
      input: {},
    },
    async () => {
      const apis = await Promise.all([
        probe("Syllabus API (läroplaner)", () =>
          syllabus("/api-info", undefined, 0),
        ),
        probe("Skolenhetsregistret", () => registry("/api-info", undefined, 0)),
        probe("Planned Educations API", () =>
          plannedEducations("/api-info", { cacheTtlMs: 0 }),
        ),
      ]);
      return {
        server: `skolverket-mcp ${SERVER_VERSION}`,
        status: apis.every((api) => api.ok)
          ? "ok"
          : apis.some((api) => api.ok)
            ? "degraded"
            : "down",
        checkedAt: new Date().toISOString(),
        apis,
      };
    },
  );
}
