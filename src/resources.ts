/**
 * Static reference resources: small code lists a client can attach as context.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { clean } from "./format.js";
import { plannedEducations } from "./tools/planned-educations.js";
import { syllabus } from "./tools/syllabus.js";

const DAY_MS = 24 * 60 * 60_000;

interface ResourceSpec {
  name: string;
  uri: string;
  title: string;
  description: string;
  load: () => Promise<unknown>;
}

const RESOURCES: ResourceSpec[] = [
  {
    name: "skolformer",
    uri: "skolverket://kodlistor/skolformer",
    title: "Skolformer (läroplansdata)",
    description:
      "Skolformskoder som används i Syllabus API, t.ex. GR, GY, GYAN, VUXGY.",
    load: async () =>
      (await syllabus("/valuestore/schooltypes", undefined, DAY_MS))
        .schoolTypes,
  },
  {
    name: "laroplaner",
    uri: "skolverket://kodlistor/laroplaner",
    title: "Gällande läroplaner",
    description:
      "Koder och namn för gällande läroplaner, t.ex. LGR22 och LGY2025.",
    load: async () =>
      (await syllabus("/curriculums", undefined, DAY_MS)).curriculums,
  },
  {
    name: "kommuner-och-lan",
    uri: "skolverket://kodlistor/kommuner-och-lan",
    title: "Kommun- och länskoder",
    description:
      "Områdeskoder (geographicalAreaCode) för alla kommuner och län.",
    load: async () =>
      (
        await plannedEducations<Array<Record<string, unknown>>>(
          "/support/geographical-areas",
          { cacheTtlMs: DAY_MS },
        )
      ).filter((area) => area.areaType !== "TOWN"),
  },
  {
    name: "gymnasieprogram",
    uri: "skolverket://kodlistor/gymnasieprogram",
    title: "Gymnasieprogram och inriktningar",
    description:
      "Programkoder och inriktningar för gymnasieskolan och anpassade gymnasieskolan.",
    load: () => plannedEducations("/support/programs", { cacheTtlMs: DAY_MS }),
  },
];

export function registerResources(server: McpServer): void {
  for (const resource of RESOURCES) {
    server.registerResource(
      resource.name,
      resource.uri,
      {
        title: resource.title,
        description: resource.description,
        mimeType: "application/json",
      },
      async (uri) => ({
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(clean(await resource.load()), null, 1),
          },
        ],
      }),
    );
  }
}
