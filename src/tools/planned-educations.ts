/**
 * Tools for the Planned Educations API v4 (the data behind Utbildningsguiden):
 * school units, statistics, surveys, upper secondary education events and
 * adult education.
 * API reference: https://api.skolverket.se/planned-educations/swagger-ui/index.html
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { config } from "../config.js";
import { clean, matches, paginate } from "../format.js";
import { type QueryValue, requestJson } from "../http-client.js";
import {
  defineTool,
  limitParam,
  offsetParam,
  pageParam,
  schoolUnitCodeParam,
  sizeParam,
} from "./shared.js";

const ACCEPT = "application/vnd.skolverket.plannededucations.api.v4.hal+json";
const REFERENCE_TTL_MS = 6 * 60 * 60_000;

type Row = Record<string, any>;

/** Calls a v4 endpoint and returns the `body` of the `{status, message, body}` envelope. */
export async function plannedEducations<T = Row>(
  path: string,
  options: {
    query?: Record<string, QueryValue>;
    body?: unknown;
    cacheTtlMs?: number;
  } = {},
): Promise<T> {
  const response = await requestJson<{ body?: T }>(
    config.plannedEducationsBaseUrl,
    `/v4${path}`,
    {
      ...options,
      headers: { Accept: ACCEPT },
    },
  );
  return (response?.body ?? response) as T;
}

/** Flattens a HAL page (`_embedded` + `page`) into `{page, items}`. */
function halPage(body: Row): { page: unknown; items: unknown } {
  const list = Object.values(body?._embedded ?? {}).find(Array.isArray) ?? [];
  return { page: body?.page, items: clean(list) };
}

/** The API rejects coordinates with fewer than four decimals. */
const coordinate = (value: number | undefined) =>
  value === undefined ? undefined : value.toFixed(6);

const typeOfSchoolingParam = z
  .string()
  .optional()
  .describe(
    "Skolformskod med små bokstäver: fsk (förskoleklass), gr (grundskola), gran (anpassad grundskola), gy (gymnasieskola), " +
      'gyan (anpassad gymnasieskola), sp, sam, vuxgr, vuxgy, vuxgran, vuxgyan, sfi. Alla koder: get_education_reference_data kind="school_types".',
  );

const geographicalAreaParam = z
  .string()
  .optional()
  .describe(
    'Kommunkod (4 siffror, t.ex. "0180" Stockholm) eller länskod (2 siffror, t.ex. "01" Stockholms län). ' +
      'Slå upp koder med get_education_reference_data kind="geographical_areas" och query.',
  );

const latitudeParam = z.coerce
  .number()
  .min(54)
  .max(70)
  .optional()
  .describe(
    "Latitud i WGS84, decimalform (t.ex. 59.3293). Kräver även longitude och distanceKm.",
  );
const longitudeParam = z.coerce
  .number()
  .min(10)
  .max(25)
  .optional()
  .describe("Longitud i WGS84, decimalform (t.ex. 18.0686).");
const distanceKmParam = z.coerce
  .number()
  .positive()
  .max(500)
  .optional()
  .describe("Sökradie i kilometer från angiven koordinat.");

const principalOrganizerParam = z
  .string()
  .optional()
  .describe(
    'Huvudmannatyp, t.ex. "Kommunal" eller "Enskild". Alla värden: get_education_reference_data kind="principal_organizer_types".',
  );

function requireCompleteCoordinates(args: {
  latitude?: number;
  longitude?: number;
  distanceKm?: number;
}): void {
  const given = [args.latitude, args.longitude, args.distanceKm].filter(
    (value) => value !== undefined,
  ).length;
  if (given !== 0 && given !== 3) {
    throw new Error(
      "Sökning nära en plats kräver latitude, longitude och distanceKm tillsammans.",
    );
  }
}

const STATISTICS_TYPES = ["fsk", "gr", "gran", "gy", "gyan"] as const;
const SURVEYS = [
  "custodiansfsk",
  "custodiansgr",
  "custodiansgran",
  "pupilsgr",
  "pupilsgy",
] as const;

const REFERENCE_PATHS = {
  school_types: "/support/school-types",
  geographical_areas: "/support/geographical-areas",
  principal_organizer_types: "/support/principal-organizer-types",
  programs: "/support/programs",
  program_variants_gy: "/support/variants/?typeOfSchooling=GY",
  program_variants_gyan: "/support/variants/?typeOfSchooling=GYAN",
  adult_school_types: "/support/adultTypeOfSchooling",
  adult_education_areas: "/adult-education-events/areas",
  instruction_languages: "/support/instruction-languages",
  distance_study_types: "/support/distance-studies",
} as const;

export function registerPlannedEducationTools(server: McpServer): void {
  defineTool(
    server,
    "search_school_units",
    {
      title: "Sök skolor",
      description:
        "Söker aktiva skolenheter i Utbildningsguidens data. Filtrera på namn, skolform, kommun/län, huvudmannatyp, årskurser " +
        "eller avstånd från en koordinat. Returnerar skolenhetskod, namn, adress, skolformer och huvudmannatyp. " +
        "Skolenhetskoden används sedan i get_school_unit, get_school_unit_statistics, get_school_unit_survey med flera.",
      input: {
        name: z
          .string()
          .optional()
          .describe('Skolans namn eller del av namnet, t.ex. "Vasaskolan".'),
        typeOfSchooling: typeOfSchoolingParam,
        geographicalAreaCode: geographicalAreaParam,
        principalOrganizerType: principalOrganizerParam,
        schoolOrientation: z
          .string()
          .optional()
          .describe(
            'Skolans inriktning, t.ex. "Waldorf", "Konfessionell", "Internationell".',
          ),
        schoolYears: z
          .string()
          .optional()
          .describe('Årskurser som skolan ska ha, t.ex. "7,8,9".'),
        resourceSchool: z
          .boolean()
          .optional()
          .describe(
            "true = endast resursskolor, false = uteslut resursskolor.",
          ),
        latitude: latitudeParam,
        longitude: longitudeParam,
        distanceKm: distanceKmParam,
        sort: z
          .string()
          .optional()
          .describe('Sortering, t.ex. "name,asc" eller "name,desc".'),
        page: pageParam,
        size: sizeParam,
      },
    },
    async (args) => {
      requireCompleteCoordinates(args);
      const body = await plannedEducations("/school-units", {
        query: {
          name: args.name,
          typeOfSchooling: args.typeOfSchooling?.toLowerCase(),
          geographicalAreaCode: args.geographicalAreaCode,
          principalOrganizerType: args.principalOrganizerType,
          schoolOrientation: args.schoolOrientation,
          schoolYears: args.schoolYears,
          Resursskola: args.resourceSchool,
          latitude: coordinate(args.latitude),
          longitude: coordinate(args.longitude),
          distance: args.distanceKm,
          coordinateSystemType:
            args.latitude !== undefined ? "WGS84" : undefined,
          sort: args.sort,
          page: args.page,
          size: args.size,
        },
      });
      return halPage(body);
    },
  );

  defineTool(
    server,
    "get_school_unit",
    {
      title: "Hämta skola",
      description:
        "Hämtar en skolenhet ur Utbildningsguiden: namn, kontaktuppgifter, besöksadress, koordinater, skolformer med årskurser, " +
        "huvudman och inriktning. Kombinera med get_school_unit_statistics och get_school_unit_survey för resultat och enkätsvar.",
      input: { schoolUnitCode: schoolUnitCodeParam },
    },
    async (args) =>
      clean(await plannedEducations(`/school-units/${args.schoolUnitCode}`)),
  );

  defineTool(
    server,
    "get_school_unit_statistics",
    {
      title: "Statistik för en skola",
      description:
        "Hämtar statistik för en skolenhet och skolform: antal elever, elever per lärare, andel behöriga lärare, resultat på nationella prov, " +
        "meritvärde och gymnasiebehörighet (gr), examensgrad, betygspoäng och antagningspoäng per program (gy). Varje mått har värden för upp till fem läsår. " +
        "Utelämna typeOfSchooling för att se vilka skolformer skolan har statistik för. Jämför med get_national_statistics.",
      input: {
        schoolUnitCode: schoolUnitCodeParam,
        typeOfSchooling: z
          .enum(STATISTICS_TYPES)
          .optional()
          .describe(
            "Skolform: fsk, gr, gran, gy eller gyan. Utelämna för att lista tillgängliga skolformer.",
          ),
      },
    },
    async (args) => {
      if (args.typeOfSchooling) {
        return clean(
          await plannedEducations(
            `/school-units/${args.schoolUnitCode}/statistics/${args.typeOfSchooling}`,
          ),
        );
      }
      const body = await plannedEducations(
        `/school-units/${args.schoolUnitCode}/statistics`,
      );
      const available = Object.keys(body?._links ?? {})
        .filter((key) => key.endsWith("-statistics"))
        .map((key) => key.replace(/-statistics$/, ""));
      return {
        schoolUnitCode: args.schoolUnitCode,
        availableTypesOfSchooling: available,
        note: "Anropa igen med typeOfSchooling satt till en av skolformerna för att hämta statistiken.",
      };
    },
  );

  defineTool(
    server,
    "get_school_unit_survey",
    {
      title: "Skolenkäten för en skola",
      description:
        "Hämtar resultat från Skolinspektionens skolenkät för en skolenhet: nöjdhet, trygghet, studiero, stöd med mera, per årskurs och termin. " +
        "Välj enkät: pupilsgr/pupilsgy (elever i grundskola/gymnasieskola) eller custodiansfsk/custodiansgr/custodiansgran (vårdnadshavare). " +
        "Utelämna survey för att se vilka enkäter som finns för skolan.",
      input: {
        schoolUnitCode: schoolUnitCodeParam,
        survey: z
          .enum(SURVEYS)
          .optional()
          .describe(
            "Vilken enkät som ska hämtas. Utelämna för att lista tillgängliga enkäter.",
          ),
      },
    },
    async (args) => {
      if (args.survey) {
        return clean(
          await plannedEducations(
            `/school-units/${args.schoolUnitCode}/nestedsurveys/${args.survey}`,
          ),
        );
      }
      const body = await plannedEducations(
        `/school-units/${args.schoolUnitCode}/nestedsurveys`,
      );
      return {
        schoolUnitCode: args.schoolUnitCode,
        availableSurveys: Object.keys(body?._links ?? {}).filter(
          (key) => key !== "self",
        ),
        note: "Anropa igen med survey satt till en av enkäterna för att hämta resultaten.",
      };
    },
  );

  defineTool(
    server,
    "get_school_unit_documents",
    {
      title: "Dokument för en skola",
      description:
        "Listar dokument kopplade till en skolenhet, främst Skolinspektionens beslut, tillsynsrapporter och skolenkätsrapporter, med titel, typ och länk till PDF.",
      input: {
        schoolUnitCode: schoolUnitCodeParam,
        typeOfSchooling: z
          .enum(STATISTICS_TYPES)
          .optional()
          .describe("Begränsa till en skolform: fsk, gr, gran, gy eller gyan."),
      },
    },
    async (args) => {
      const suffix = args.typeOfSchooling ? `/${args.typeOfSchooling}` : "";
      return clean(
        await plannedEducations(
          `/school-units/${args.schoolUnitCode}/documents${suffix}`,
        ),
      );
    },
  );

  defineTool(
    server,
    "get_school_unit_education_events",
    {
      title: "Gymnasieutbildningar på en skola",
      description:
        "Listar de gymnasieutbildningar (program och inriktningar) som en skolenhet erbjuder, med antagningspoäng och programvarianter. " +
        "Ange studyPathCode för att hämta ett enskilt program på skolan.",
      input: {
        schoolUnitCode: schoolUnitCodeParam,
        studyPathCode: z
          .string()
          .optional()
          .describe(
            'Programkod, t.ex. "NA25". Utelämna för alla program på skolan.',
          ),
      },
    },
    async (args) => {
      const suffix = args.studyPathCode
        ? `/${encodeURIComponent(args.studyPathCode.trim())}`
        : "";
      return clean(
        await plannedEducations(
          `/school-units/${args.schoolUnitCode}/education-events${suffix}`,
        ),
      );
    },
  );

  defineTool(
    server,
    "search_education_events",
    {
      title: "Sök gymnasieutbildningar",
      description:
        "Söker gymnasieutbildningar (utbildningstillfällen i gymnasieskolan och anpassade gymnasieskolan) över alla skolor: " +
        "vilka skolor som erbjuder ett visst program i en kommun eller nära en plats, med antagningspoäng. " +
        'Sätt countOnly för att bara få antalet träffar. Programkoder: get_education_reference_data kind="programs".',
      input: {
        studyPathCode: z
          .string()
          .optional()
          .describe(
            'Program- eller inriktningskod, t.ex. "NA25" (Naturvetenskapsprogrammet) eller "EK25".',
          ),
        name: z
          .string()
          .optional()
          .describe("Skolans namn eller ett helt ord ur namnet."),
        typeOfSchooling: z
          .enum(["gy", "gyan"])
          .optional()
          .describe("gy = gymnasieskola, gyan = anpassad gymnasieskola."),
        geographicalAreaCode: geographicalAreaParam,
        principalOrganizerType: principalOrganizerParam,
        schoolOrientation: z
          .string()
          .optional()
          .describe('Skolans inriktning, t.ex. "Waldorf".'),
        programVariants: z
          .string()
          .optional()
          .describe(
            'En eller flera programvarianter, kommaseparerade (t.ex. spetsutbildning, riksrekryterande). Värden: get_education_reference_data kind="program_variants_gy".',
          ),
        resourceSchool: z
          .boolean()
          .optional()
          .describe(
            "true = endast resursskolor, false = uteslut resursskolor.",
          ),
        latitude: latitudeParam,
        longitude: longitudeParam,
        distanceKm: distanceKmParam,
        sort: z.string().optional().describe('Sortering, t.ex. "name,asc".'),
        countOnly: z
          .boolean()
          .default(false)
          .describe("Returnera endast antalet träffar."),
        page: pageParam,
        size: sizeParam,
      },
    },
    async (args) => {
      requireCompleteCoordinates(args);
      const filters = {
        name: args.name,
        studyPathCode: args.studyPathCode?.trim(),
        ProgramVariantList: args.programVariants,
        principalOrganizerType: args.principalOrganizerType,
        schoolOrientation: args.schoolOrientation,
        geographicalAreaCode: args.geographicalAreaCode,
        typeOfSchooling: args.typeOfSchooling,
        resursskolaFilter: args.resourceSchool,
        latitude: coordinate(args.latitude),
        longitude: coordinate(args.longitude),
        distance: args.distanceKm,
      };
      if (args.countOnly) {
        return {
          count: await plannedEducations("/education-events-new-count", {
            query: filters,
          }),
        };
      }
      const body = await plannedEducations("/education-events-new", {
        query: {
          ...filters,
          sort: args.sort,
          page: args.page,
          size: args.size,
        },
      });
      return halPage(body);
    },
  );

  defineTool(
    server,
    "get_secondary_school_admission",
    {
      title: "Antagningspoäng och elevantal per program",
      description:
        "Hämtar antagningspoäng (lägsta och medel), antal elever och inriktningar för ett eller flera program på angivna gymnasieskolor. " +
        "Praktiskt för att jämföra samma program på flera skolor i ett anrop.",
      input: {
        programs: z
          .array(
            z.object({
              schoolUnitCode: schoolUnitCodeParam,
              studyPathCode: z
                .string()
                .min(1)
                .describe('Programkod, t.ex. "EK25".'),
              typeOfSchooling: z
                .enum(["gy", "gyan"])
                .default("gy")
                .describe("gy eller gyan."),
            }),
          )
          .min(1)
          .max(50)
          .describe(
            "Kombinationer av skolenhet och program att hämta uppgifter för.",
          ),
      },
    },
    async (args) =>
      clean(
        await plannedEducations("/school-unit-secondary", {
          body: args.programs,
          cacheTtlMs: 0,
        }),
      ),
  );

  defineTool(
    server,
    "calculate_distance_to_school_unit",
    {
      title: "Avstånd till en skola",
      description:
        "Beräknar avståndet (fågelvägen) mellan en skolenhet och en koordinat i WGS84.",
      input: {
        schoolUnitCode: schoolUnitCodeParam,
        latitude: z.coerce
          .number()
          .min(54)
          .max(70)
          .describe("Latitud i WGS84, t.ex. 59.3293."),
        longitude: z.coerce
          .number()
          .min(10)
          .max(25)
          .describe("Longitud i WGS84, t.ex. 18.0686."),
      },
    },
    async (args) =>
      clean(
        await plannedEducations(
          `/school-units/${args.schoolUnitCode}/distanceFrom`,
          {
            query: {
              latitude: coordinate(args.latitude),
              longitude: coordinate(args.longitude),
              coordinateSystemType: "WGS84",
            },
          },
        ),
      ),
  );

  defineTool(
    server,
    "get_national_statistics",
    {
      title: "Rikssnitt",
      description:
        "Hämtar riksgenomsnitt för en skolform, att jämföra en skolas statistik mot: lärartäthet, behöriga lärare, nationella prov, meritvärde med mera. " +
        'För gymnasieskolan (gy) redovisas rikssnittet per program och programCode krävs (Gy25-koder, t.ex. "NA25").',
      input: {
        typeOfSchooling: z
          .enum(STATISTICS_TYPES)
          .describe("Skolform: fsk, gr, gran, gy eller gyan."),
        programCode: z
          .string()
          .optional()
          .describe('Programkod. Krävs för gy, t.ex. "NA25" eller "EK25".'),
      },
    },
    async (args) => {
      if (args.typeOfSchooling === "gy") {
        if (!args.programCode?.trim()) {
          throw new Error(
            'programCode krävs för gymnasieskolan, t.ex. "NA25". Programkoder: get_education_reference_data kind="programs".',
          );
        }
        const code = encodeURIComponent(args.programCode.trim());
        return clean(
          await plannedEducations(`/statistics/national-values/gy/${code}`, {
            cacheTtlMs: REFERENCE_TTL_MS,
          }),
        );
      }
      return clean(
        await plannedEducations(
          `/statistics/national-values/${args.typeOfSchooling}`,
          { cacheTtlMs: REFERENCE_TTL_MS },
        ),
      );
    },
  );

  defineTool(
    server,
    "get_salsa_statistics",
    {
      title: "SALSA-statistik",
      description:
        "Hämtar SALSA, Skolverkets modell som jämför grundskolors betygsresultat i årskurs 9 med vad som kan förväntas utifrån elevsammansättningen " +
        "(föräldrars utbildningsnivå, andel nyinvandrade, andel pojkar). Visar faktiskt och modellberäknat meritvärde och avvikelsen mellan dem. " +
        "Ange schoolUnitCode för en skola, eller filtrera alla skolor på kommun/län och namn.",
      input: {
        schoolUnitCode: schoolUnitCodeParam
          .optional()
          .describe(
            "Skolenhetskod (8 siffror) för att hämta en enskild skola.",
          ),
        geographicalAreaCode: z
          .string()
          .optional()
          .describe(
            "Kommunkod (4 siffror) eller länskod (2 siffror) att filtrera på när alla skolor listas.",
          ),
        name: z
          .string()
          .optional()
          .describe("Fritext som ska finnas i skolans namn."),
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      if (args.schoolUnitCode) {
        return clean(
          await plannedEducations(
            `/statistics/all-schools/salsa/${args.schoolUnitCode}`,
          ),
        );
      }
      const body = await plannedEducations("/statistics/all-schools/salsa", {
        cacheTtlMs: REFERENCE_TTL_MS,
      });
      const all: Row[] = body?.compulsorySchoolUnitSalsaMetricList ?? [];
      const area = args.geographicalAreaCode?.trim();
      const hits = all.filter(
        (unit) =>
          matches(args.name, unit.name) &&
          (!area || String(unit.geographicalAreaCode ?? "").startsWith(area)),
      );
      const page = paginate(hits, args.offset, args.limit);
      return {
        timePeriod: body?.timePeriod,
        ...page,
        items: clean(page.items),
      };
    },
  );

  defineTool(
    server,
    "search_adult_education",
    {
      title: "Sök vuxenutbildning",
      description:
        "Söker utbildningstillfällen inom vuxenutbildningen: komvux (grundläggande och gymnasial nivå), sfi, yrkeshögskola, folkhögskola med flera. " +
        "Filtrera på sökord, ort, kommun/län, utbildningsform, distans, studietakt och terminsstart. " +
        "Returnerar titel, anordnare, ort, studietakt, startdatum och id. Hämta detaljer med get_adult_education_event.",
      input: {
        searchTerm: z
          .string()
          .optional()
          .describe('Sökord, t.ex. "programmering" eller "undersköterska".'),
        town: z
          .string()
          .optional()
          .describe('Studieort(er), kommaseparerade, t.ex. "Solna,Göteborg".'),
        municipality: z
          .string()
          .optional()
          .describe('Kommun(er) med namn, t.ex. "Malmö".'),
        county: z
          .string()
          .optional()
          .describe('Län med namn, t.ex. "Skåne län".'),
        geographicalAreaCode: geographicalAreaParam,
        typeOfSchool: z
          .string()
          .optional()
          .describe(
            'Utbildningsform, t.ex. "yh" (yrkeshögskola), "sfi", "komvuxgycourses". Alla koder: get_education_reference_data kind="adult_school_types".',
          ),
        distance: z
          .boolean()
          .optional()
          .describe(
            "true = endast distansutbildningar, false = endast platsbundna.",
          ),
        paceOfStudy: z
          .string()
          .optional()
          .describe(
            'Studietakt i procent: ett värde ("100"), flera ("50,100") eller intervall ("25-75").',
          ),
        semesterStartFrom: z
          .string()
          .optional()
          .describe(
            'Terminsstart som intervall ÅÅÅÅ-MM-DDTOÅÅÅÅ-MM-DD, t.ex. "2027-01-01TO2027-06-30". Flera intervall kommasepareras.',
          ),
        directionIds: z
          .string()
          .optional()
          .describe(
            'Inriktnings-id, kommaseparerade. Hämtas med get_education_reference_data kind="adult_education_areas".',
          ),
        instructionLanguages: z
          .string()
          .optional()
          .describe('Undervisningsspråk, t.ex. "swe" eller "eng".'),
        basicEligibilityOnly: z
          .boolean()
          .optional()
          .describe(
            "true = endast utbildningar som bara kräver grundläggande behörighet.",
          ),
        sort: z
          .string()
          .optional()
          .describe(
            'Sortering, t.ex. "titleSv:asc" eller "semesterStartFrom:asc".',
          ),
        countOnly: z
          .boolean()
          .default(false)
          .describe("Returnera endast antalet träffar."),
        page: pageParam,
        size: sizeParam,
      },
    },
    async (args) => {
      const filters = {
        searchTerm: args.searchTerm,
        town: args.town,
        municipality: args.municipality,
        county: args.county,
        geographicalAreaCode: args.geographicalAreaCode,
        typeOfSchool: args.typeOfSchool,
        distance: args.distance,
        paceOfStudy: args.paceOfStudy,
        semesterStartFrom: args.semesterStartFrom,
        directionIds: args.directionIds,
        instructionLanguages: args.instructionLanguages,
        recommendedPriorKnowledge: args.basicEligibilityOnly
          ? "grundlaggande"
          : undefined,
      };
      if (args.countOnly) {
        return {
          count: await plannedEducations("/adult-education-events-count", {
            query: filters,
          }),
        };
      }
      const body = await plannedEducations("/adult-education-events", {
        query: {
          ...filters,
          sort: args.sort,
          page: args.page,
          size: args.size,
        },
      });
      return halPage(body);
    },
  );

  defineTool(
    server,
    "get_adult_education_event",
    {
      title: "Hämta vuxenutbildning",
      description:
        "Hämtar ett utbildningstillfälle inom vuxenutbildningen i detalj: beskrivning, behörighetskrav, omfattning, studietakt, start, avgift, " +
        "studiemedelsrätt och anordnarens kontaktuppgifter.",
      input: {
        id: z
          .string()
          .min(5)
          .describe(
            'Utbildningstillfällets id (educationEventId) från search_adult_education, t.ex. "e.myh.yh.32400".',
          ),
      },
    },
    async (args) =>
      clean(
        await plannedEducations(
          `/adult-education-events/${encodeURIComponent(args.id.trim())}`,
        ),
      ),
  );

  defineTool(
    server,
    "get_education_reference_data",
    {
      title: "Kodlistor för skolor och utbildningar",
      description:
        'Hämtar kodlistor som används som filter i de andra verktygen: geographical_areas (kommun- och länskoder, sök med query, t.ex. "Malmö"), ' +
        "school_types (skolformskoder), principal_organizer_types (huvudmannatyper), programs (gymnasieprogram och inriktningar), " +
        "program_variants_gy/program_variants_gyan, adult_school_types (utbildningsformer inom vuxenutbildningen), " +
        "adult_education_areas (utbildningsområden med inriktnings-id), instruction_languages och distance_study_types.",
      input: {
        kind: z
          .enum(
            Object.keys(REFERENCE_PATHS) as [
              keyof typeof REFERENCE_PATHS,
              ...Array<keyof typeof REFERENCE_PATHS>,
            ],
          )
          .describe("Vilken kodlista som ska hämtas."),
        query: z
          .string()
          .optional()
          .describe(
            "Fritext som ska finnas i kod eller namn, t.ex. en kommun.",
          ),
        areaType: z
          .enum(["MUNICIPALITY", "COUNTY", "TOWN"])
          .optional()
          .describe("Endast för geographical_areas: kommun, län eller ort."),
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const body = await plannedEducations<unknown>(
        REFERENCE_PATHS[args.kind],
        { cacheTtlMs: REFERENCE_TTL_MS },
      );
      const embedded = (body as Row)?._embedded;
      const data = clean(
        embedded
          ? (Object.values(embedded).find(Array.isArray) ?? embedded)
          : body,
      );

      // Nested structures (programs, areas) are filtered on their top-level entries.
      const groups: Array<[string | undefined, Row[]]> = Array.isArray(data)
        ? [[undefined, data as Row[]]]
        : Object.entries(data as Row).filter(
            (entry): entry is [string, Row[]] => Array.isArray(entry[1]),
          );

      const result: Row = { kind: args.kind };
      for (const [group, list] of groups) {
        const hits = list.filter((item) => {
          if (typeof item !== "object" || item === null)
            return matches(args.query, String(item));
          if (args.areaType && item.areaType !== args.areaType) return false;
          return matches(
            args.query,
            item.code,
            item.name,
            item.displayName,
            item.nameEn,
            item.id,
          );
        });
        const page = paginate(hits, args.offset, args.limit);
        if (group === undefined) Object.assign(result, page);
        else result[group] = page;
      }
      return result;
    },
  );
}
