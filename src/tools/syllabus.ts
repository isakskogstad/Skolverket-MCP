/**
 * Tools for Skolverket's Syllabus API (läroplaner, ämnen, kurser, program).
 * API reference: https://api.skolverket.se/syllabus/swagger-ui/index.html
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { config } from "../config.js";
import { clean, matches, paginate } from "../format.js";
import { type QueryValue, requestJson } from "../http-client.js";
import { dateParam, defineTool, limitParam, offsetParam } from "./shared.js";

const LIST_TTL_MS = 60 * 60_000;

type Row = Record<string, any>;

export function syllabus<T = Row>(
  path: string,
  query?: Record<string, QueryValue>,
  cacheTtlMs?: number,
): Promise<T> {
  return requestJson<T>(config.syllabusBaseUrl, `/v1${path}`, {
    query,
    cacheTtlMs,
  });
}

const schooltypeParam = z
  .string()
  .optional()
  .describe(
    "Skolformskod, t.ex. GR (grundskola), GRAN (anpassad grundskola), GY (gymnasieskola), GYAN (anpassad gymnasieskola), " +
      'VUXGR/VUXGY (komvux), VUXSFI (sfi), SAM, SP, FKLASS, FTH. Alla koder: get_syllabus_reference_data med kind="school_types".',
  );

const timespanParam = z
  .enum(["LATEST", "FUTURE", "EXPIRED", "MODIFIED"])
  .default("LATEST")
  .describe(
    "LATEST = gällande (standard), FUTURE = beslutade men ej ikraftträdda, EXPIRED = upphörda, MODIFIED = ändrade.",
  );

const listDateParam = dateParam.describe(
  "Visa det som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum.",
);
const detailDateParam = dateParam.describe(
  "Hämta den version som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum.",
);
const versionParam = z.coerce
  .number()
  .int()
  .min(1)
  .optional()
  .describe(
    "Specifikt versionsnummer. Utelämna för gällande version. Versioner listas med get_syllabus_versions.",
  );

/** Fetches one entity, either the version valid at `date` or an explicit version. */
async function fetchDetail(
  kind: string,
  key: string,
  args: { code: string; version?: number; date?: string },
): Promise<unknown> {
  const code = encodeURIComponent(args.code.trim());
  const response =
    args.version !== undefined
      ? await syllabus(`/${kind}/${code}/versions/${args.version}`)
      : await syllabus(`/${kind}/${code}`, { date: args.date });
  return clean(response[key] ?? response);
}

export function registerSyllabusTools(server: McpServer): void {
  defineTool(
    server,
    "search_subjects",
    {
      title: "Sök ämnen",
      description:
        "Söker ämnen (ämnesplaner/kursplaner) i Skolverkets läroplansdata. Fritextfiltret matchar ämnets namn och kod. " +
        "Returnerar kod, namn, skolformer, giltighetsdatum och (valfritt) ämnets kurser/nivåer. " +
        "Gymnasieskolan har både Gy11-ämnen (har canceledDate, t.ex. MAT med kurserna Matematik 1a–5) och Gy25-ämnen " +
        "(t.ex. MATE med nivåer). Hämta fullständig text med get_subject.",
      input: {
        query: z
          .string()
          .optional()
          .describe(
            'Fritext som ska finnas i ämnets namn eller kod, t.ex. "matematik".',
          ),
        schooltype: schooltypeParam,
        timespan: timespanParam,
        typeOfSyllabus: z
          .string()
          .optional()
          .describe(
            'Typ av styrdokument, t.ex. SUBJECT_SYLLABUS eller COURSE_SYLLABUS. Alla värden: get_syllabus_reference_data med kind="types_of_syllabus".',
          ),
        date: listDateParam,
        includeCourses: z
          .boolean()
          .default(false)
          .describe(
            "Ta med ämnets kurser/nivåer (kod, namn, poäng) för varje träff.",
          ),
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const response = await syllabus<{ subjects?: Row[] }>(
        "/subjects",
        {
          schooltype: args.schooltype,
          timespan: args.timespan,
          typeOfSyllabus: args.typeOfSyllabus,
          date: args.date,
        },
        LIST_TTL_MS,
      );
      const hits = (response.subjects ?? []).filter((s) =>
        matches(args.query, s.name, s.code),
      );
      const page = paginate(hits, args.offset, args.limit);
      return {
        ...page,
        items: page.items.map((s) => ({
          code: s.code,
          name: s.name,
          schoolTypes: s.schoolTypes,
          typeOfSyllabus: s.typeOfSyllabus,
          version: s.version,
          startDate: s.startDate,
          endDate: s.endDate,
          canceledDate: s.canceledDate,
          courseCount: s.courses?.length,
          ...(args.includeCourses
            ? {
                courses: (s.courses ?? []).map((c: Row) => ({
                  code: c.code,
                  name: c.name,
                  points: c.points,
                })),
              }
            : {}),
        })),
      };
    },
  );

  defineTool(
    server,
    "get_subject",
    {
      title: "Hämta ämne",
      description:
        "Hämtar ett ämne i sin helhet: syfte, centralt innehåll, betygskriterier/kunskapskrav och (för gymnasiet) ämnets kurser eller nivåer. " +
        "Exempel på koder: GRGRMAT01 (matematik, grundskolan), MAT (matematik Gy11), MATE (matematik Gy25). Hitta koder med search_subjects.",
      input: {
        code: z.string().min(1).describe('Ämneskod, t.ex. "GRGRMAT01".'),
        version: versionParam,
        date: detailDateParam,
      },
      truncationHint:
        "Ämnet är stort. Hämta enskilda kurser/nivåer med get_course i stället.",
    },
    (args) => fetchDetail("subjects", "subject", args),
  );

  defineTool(
    server,
    "search_courses",
    {
      title: "Sök kurser",
      description:
        "Söker kurser (Gy11, komvux) och nivåer (Gy25) i Skolverkets läroplansdata. Fritextfiltret matchar kursens namn och kod; " +
        "subjectCode begränsar till ett ämne. Returnerar kurskod, namn, poäng och ämne. Hämta centralt innehåll och betygskriterier med get_course.",
      input: {
        query: z
          .string()
          .optional()
          .describe(
            'Fritext som ska finnas i kursens namn eller kod, t.ex. "matematik 1".',
          ),
        subjectCode: z
          .string()
          .optional()
          .describe('Ämneskod att begränsa till, t.ex. "MAT" eller "MATE".'),
        schooltype: schooltypeParam,
        timespan: timespanParam,
        date: listDateParam,
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const response = await syllabus<{ courses?: Row[] }>(
        "/courses",
        {
          schooltype: args.schooltype,
          timespan: args.timespan,
          date: args.date,
        },
        LIST_TTL_MS,
      );
      const subjectCode = args.subjectCode?.trim().toUpperCase();
      const hits = (response.courses ?? []).filter(
        (c) =>
          matches(args.query, c.courseName, c.courseCode) &&
          (!subjectCode ||
            String(c.subjectParent?.subjectCode ?? "").toUpperCase() ===
              subjectCode),
      );
      const page = paginate(hits, args.offset, args.limit);
      return {
        ...page,
        items: page.items.map((c) => ({
          code: c.courseCode,
          name: c.courseName,
          points: c.coursePoints,
          subjectCode: c.subjectParent?.subjectCode,
          subjectName: c.subjectParent?.subjectName,
          schoolTypes: c.subjectParent?.schoolTypes,
          subjectCanceledDate: c.subjectParent?.canceledDate,
        })),
      };
    },
  );

  defineTool(
    server,
    "get_course",
    {
      title: "Hämta kurs",
      description:
        "Hämtar en kurs eller nivå i sin helhet: centralt innehåll, betygskriterier (E–A), poäng och ämnets syfte. " +
        "Exempel: MATMAT01c (Matematik 1c, Gy11), MATE1C00X (Matematik nivå 1c, Gy25). Hitta koder med search_courses.",
      input: {
        code: z.string().min(1).describe('Kurskod, t.ex. "MATMAT01c".'),
        version: versionParam,
        date: detailDateParam,
      },
    },
    (args) => fetchDetail("courses", "course", args),
  );

  defineTool(
    server,
    "search_programs",
    {
      title: "Sök program",
      description:
        "Söker gymnasieprogram och andra studievägar (nationella program, vidareutbildning, utbildningar med egna examensmål). " +
        "Returnerar programkod, namn, kategori (yrkes-/högskoleförberedande) och inriktningar. " +
        "Gy25-program har koder som slutar på 25 (t.ex. NA25, TE25); Gy11-program (NA, TE) har canceledDate men gäller för elever som började före 2025.",
      input: {
        query: z
          .string()
          .optional()
          .describe(
            'Fritext som ska finnas i programmets namn eller kod, t.ex. "teknik".',
          ),
        schooltype: schooltypeParam,
        timespan: timespanParam,
        typeOfStudyPath: z
          .enum([
            "ALL",
            "PROGRAM",
            "PROGRAM25",
            "FOURTH_TECHNICAL_YEAR",
            "FOURTH_TECHNICAL_YEAR25",
          ])
          .optional()
          .describe("Typ av studieväg. PROGRAM = Gy11, PROGRAM25 = Gy25."),
        date: listDateParam,
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const response = await syllabus<{ programs?: Row[] }>(
        "/programs",
        {
          schooltype: args.schooltype,
          timespan: args.timespan,
          typeOfStudyPath: args.typeOfStudyPath,
          date: args.date,
        },
        LIST_TTL_MS,
      );
      const hits = (response.programs ?? []).filter((p) =>
        matches(args.query, p.name, p.code, p.englishName),
      );
      const page = paginate(hits, args.offset, args.limit);
      return {
        ...page,
        items: page.items.map((p) => ({
          code: p.code,
          name: p.name,
          englishName: p.englishName,
          category: p.category,
          studyPathType: p.studyPathType,
          schoolTypes: p.schoolTypes,
          version: p.version,
          startDate: p.startDate,
          endDate: p.endDate,
          canceledDate: p.canceledDate,
          orientations: (p.orientations ?? []).map((o: Row) => ({
            code: o.code,
            name: o.name,
            points: o.points,
          })),
        })),
      };
    },
  );

  defineTool(
    server,
    "get_program",
    {
      title: "Hämta program",
      description:
        "Hämtar ett program i sin helhet: examensmål, inriktningar, gymnasiegemensamma och programgemensamma ämnen, programfördjupning och yrkesutgångar. " +
        "Exempel: NA25 (Naturvetenskapsprogrammet Gy25), NA (Gy11). Hitta koder med search_programs.",
      input: {
        code: z.string().min(1).describe('Programkod, t.ex. "NA25".'),
        version: versionParam,
        date: detailDateParam,
      },
    },
    (args) => fetchDetail("programs", "program", args),
  );

  defineTool(
    server,
    "list_curriculums",
    {
      title: "Lista läroplaner",
      description:
        "Listar läroplaner med kod, namn och skolformer, t.ex. LGR22 (grundskolan), LGY2025 och GY2011 (gymnasieskolan), " +
        "FÖ2011 (förskolan), VU2013 (vuxenutbildningen). Hämta läroplanens text med get_curriculum.",
      input: {
        schooltype: schooltypeParam,
        timespan: timespanParam,
        date: listDateParam,
      },
    },
    async (args) => {
      const response = await syllabus<{ curriculums?: Row[] }>(
        "/curriculums",
        {
          schooltype: args.schooltype,
          timespan: args.timespan,
          date: args.date,
        },
        LIST_TTL_MS,
      );
      const items = clean(response.curriculums ?? []) as Row[];
      return { total: items.length, items };
    },
  );

  defineTool(
    server,
    "get_curriculum",
    {
      title: "Hämta läroplan",
      description:
        "Hämtar en läroplans text: värdegrund och uppdrag, övergripande mål och riktlinjer med mera. " +
        "Utan sectionIndex returneras en innehållsförteckning över avsnitten; ange sectionIndex för att läsa ett avsnitt i fulltext.",
      input: {
        code: z
          .string()
          .min(1)
          .describe(
            'Läroplanskod, t.ex. "LGR22". Koder listas med list_curriculums.',
          ),
        sectionIndex: z.coerce
          .number()
          .int()
          .min(0)
          .optional()
          .describe(
            "Index för det avsnitt som ska returneras i fulltext (från innehållsförteckningen).",
          ),
        version: versionParam,
        date: detailDateParam,
      },
    },
    async (args) => {
      const curriculum = (await fetchDetail(
        "curriculums",
        "curriculum",
        args,
      )) as Row;
      const sections: Row[] = Array.isArray(curriculum.sections)
        ? curriculum.sections
        : [];
      const { sections: _omitted, ...meta } = curriculum;

      if (args.sectionIndex !== undefined) {
        const section = sections[args.sectionIndex];
        if (!section) {
          throw new Error(
            `sectionIndex ${args.sectionIndex} finns inte. Läroplanen har ${sections.length} avsnitt (index 0–${sections.length - 1}).`,
          );
        }
        return {
          ...meta,
          sectionIndex: args.sectionIndex,
          sectionCount: sections.length,
          section,
        };
      }

      return {
        ...meta,
        sectionCount: sections.length,
        sections: sections.map((section, index) => ({
          sectionIndex: index,
          heading: section.heading,
          type: section.type,
          characters: String(section.content ?? "").length,
        })),
        note: "Ange sectionIndex för att läsa ett avsnitt i fulltext.",
      };
    },
  );

  defineTool(
    server,
    "get_syllabus_versions",
    {
      title: "Versionshistorik",
      description:
        "Listar alla versioner av ett ämne, en kurs, ett program eller en läroplan med versionsnummer, giltighetsdatum och författning (SKOLFS). " +
        "Hämta sedan en viss version genom att ange version i get_subject, get_course, get_program eller get_curriculum.",
      input: {
        type: z
          .enum(["subject", "course", "program", "curriculum"])
          .describe("Vilken sorts styrdokument koden avser."),
        code: z
          .string()
          .min(1)
          .describe("Kod för ämnet, kursen, programmet eller läroplanen."),
      },
    },
    async (args) => {
      const response = await syllabus(
        `/${args.type}s/${encodeURIComponent(args.code.trim())}/versions`,
      );
      const list = Object.values(response).find(Array.isArray) as
        Row[] | undefined;
      const versions = (clean(list ?? []) as Row[]).map((v) => ({
        version: v.version,
        code: v.code ?? v.courseCode,
        name: v.name ?? v.courseName,
        startDate: v.startDate,
        endDate: v.endDate,
        modifiedDate: v.modifiedDate,
        skolfsGrund: v.skolfsGrund,
        skolfsAndring: v.skolfsAndring,
        versionInfo: v.versionInfo,
      }));
      return {
        type: args.type,
        code: args.code,
        total: versions.length,
        versions,
      };
    },
  );

  defineTool(
    server,
    "get_syllabus_reference_data",
    {
      title: "Kodlistor för läroplansdata",
      description:
        "Hämtar kodlistor ur Syllabus API: skolformer (school_types, expired_school_types), typer av styrdokument (types_of_syllabus), " +
        "alla ämnes- och kurskoder (subject_and_course_codes, ca 4 500 st) och studievägskoder för program, inriktningar och profiler " +
        "(study_path_codes, ca 2 900 st). De stora listorna bör filtreras med query.",
      input: {
        kind: z
          .enum([
            "school_types",
            "expired_school_types",
            "types_of_syllabus",
            "subject_and_course_codes",
            "study_path_codes",
          ])
          .describe("Vilken kodlista som ska hämtas."),
        query: z
          .string()
          .optional()
          .describe("Fritext som ska finnas i kod eller namn."),
        schooltype: z
          .string()
          .optional()
          .describe(
            'Endast för study_path_codes: begränsa till skolform, t.ex. "GY".',
          ),
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const paths = {
        school_types: "/valuestore/schooltypes",
        expired_school_types: "/valuestore/schooltypes/expired",
        types_of_syllabus: "/valuestore/typeofsyllabus",
        subject_and_course_codes: "/valuestore/subjectandcoursecodes",
        study_path_codes: "/valuestore/studypathcodes",
      } as const;
      const query =
        args.kind === "study_path_codes"
          ? { schooltype: args.schooltype }
          : undefined;
      const response = await syllabus(paths[args.kind], query, LIST_TTL_MS);
      const list =
        (Object.values(response).find(Array.isArray) as Row[] | undefined) ??
        [];
      const hits = list.filter((item) =>
        matches(
          args.query,
          item.code,
          item.name,
          item.description,
          item.programName,
          item.subjectName,
          item.courseName,
        ),
      );
      return {
        kind: args.kind,
        ...paginate(clean(hits) as Row[], args.offset, args.limit),
      };
    },
  );
}
