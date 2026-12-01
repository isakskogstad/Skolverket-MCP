/**
 * Tools for Skolenhetsregistret v2: the authoritative register of school
 * units, organizers (huvudmän), education providers and contracts.
 * API reference: https://api.skolverket.se/skolenhetsregistret/swagger-ui/index.html
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { config } from "../config.js";
import { clean, matches, paginate } from "../format.js";
import { type QueryValue, requestJson } from "../http-client.js";
import {
  dateParam,
  defineTool,
  limitParam,
  offsetParam,
  schoolUnitCodeParam,
} from "./shared.js";

const LIST_TTL_MS = 60 * 60_000;

type Row = Record<string, any>;

export function registry<T = Row>(
  path: string,
  query?: Record<string, QueryValue>,
  cacheTtlMs?: number,
): Promise<T> {
  return requestJson<T>(config.schoolRegistryBaseUrl, `/v2${path}`, {
    query,
    cacheTtlMs,
  });
}

const orgNumberParam = z
  .string()
  .regex(
    /^\d{10}$/,
    "Organisationsnummer anges med 10 siffror utan bindestreck",
  )
  .describe(
    'Organisationsnummer, 10 siffror utan bindestreck (t.ex. "2120000142" för Stockholms kommun).',
  );

const searchDateParam = dateParam.describe(
  "Visa uppgifterna som de var detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum.",
);

const modifiedAfterParam = dateParam.describe(
  "Endast poster som ändrats från och med detta datum (ÅÅÅÅ-MM-DD).",
);

/** Unwraps the JSON:API-style envelope used by single-entity endpoints. */
function unwrapEntity(response: Row): unknown {
  const { data, included, meta } = response;
  const { attributes, type: _type, ...identifiers } = data ?? {};
  return clean({ ...identifiers, ...attributes, included, meta });
}

export function registerSchoolRegistryTools(server: McpServer): void {
  defineTool(
    server,
    "search_school_registry",
    {
      title: "Sök i Skolenhetsregistret",
      description:
        "Söker skolenheter i Skolenhetsregistret, som även innehåller vilande, upphörda och planerade enheter. " +
        "Filtrera på kommun, skolform, status, huvudmannens organisationsnummer och/eller namn. Returnerar namn, skolenhetskod och status. " +
        "För aktiva skolor med adress, statistik och sökning nära en plats är search_school_units ofta bättre. Detaljer: get_school_registry_unit.",
      input: {
        name: z
          .string()
          .optional()
          .describe("Fritext som ska finnas i skolenhetens namn."),
        municipalityCode: z
          .string()
          .regex(/^\d{4}$/, "Kommunkod anges med 4 siffror")
          .optional()
          .describe(
            'Kommunkod, 4 siffror (t.ex. "0180" Stockholm, "1280" Malmö). Slå upp med get_education_reference_data kind="geographical_areas".',
          ),
        schoolType: z
          .enum([
            "FKLASS",
            "FTH",
            "OPPFTH",
            "GR",
            "GRAN",
            "SP",
            "SAM",
            "GY",
            "GYAN",
            "VUX",
          ])
          .optional()
          .describe(
            "Skolform: FKLASS förskoleklass, FTH fritidshem, OPPFTH öppen fritidsverksamhet, GR grundskola, GRAN anpassad grundskola, SP specialskola, SAM sameskola, GY gymnasieskola, GYAN anpassad gymnasieskola, VUX komvux.",
          ),
        status: z
          .enum(["AKTIV", "VILANDE", "UPPHORT", "PLANERAD"])
          .optional()
          .describe("Skolenhetens status. Utelämna för alla statusar."),
        organizationNumber: orgNumberParam
          .optional()
          .describe(
            "Begränsa till skolenheter hos huvudmannen med detta organisationsnummer (10 siffror).",
          ),
        schoolUnitType: z
          .enum(["SKOLENHET", "CENTRAL", "UTLAND"])
          .optional()
          .describe("Typ av skolenhet."),
        modifiedAfter: modifiedAfterParam,
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const response = await registry(
        "/school-units",
        {
          municipality_code: args.municipalityCode,
          school_type: args.schoolType,
          status: args.status,
          organization_number: args.organizationNumber,
          school_unit_type: args.schoolUnitType,
          meta_modified_after: args.modifiedAfter,
        },
        LIST_TTL_MS,
      );
      const units: Row[] = response.data?.attributes ?? [];
      const hits = units.filter((unit) => matches(args.name, unit.name));
      return {
        ...paginate(hits, args.offset, args.limit),
        extractDate: response.meta?.extractDate,
      };
    },
  );

  defineTool(
    server,
    "get_school_registry_unit",
    {
      title: "Hämta skolenhet ur Skolenhetsregistret",
      description:
        "Hämtar registeruppgifter för en skolenhet: namn, status, start-/slutdatum, adresser med koordinater, rektor, kontaktuppgifter, " +
        "skolformer med årskurser, inriktning och huvudman. Fungerar även för upphörda enheter och för historiska datum.",
      input: {
        schoolUnitCode: schoolUnitCodeParam,
        searchDate: searchDateParam,
      },
    },
    async (args) =>
      unwrapEntity(
        await registry(`/school-units/${args.schoolUnitCode}`, {
          search_date: args.searchDate,
        }),
      ),
  );

  defineTool(
    server,
    "search_organizers",
    {
      title: "Sök huvudmän",
      description:
        "Söker huvudmän (kommuner, regioner, staten och enskilda huvudmän som friskolekoncerner) i Skolenhetsregistret. " +
        "Returnerar namn, organisationsnummer och huvudmannatyp. Detaljer och huvudmannens skolenheter: get_organizer.",
      input: {
        name: z
          .string()
          .optional()
          .describe(
            'Fritext som ska finnas i huvudmannens namn, t.ex. "Academedia".',
          ),
        organizerType: z
          .enum([
            "KOMMUN",
            "REGION",
            "STAT",
            "SAME",
            "ENSKILD",
            "SPECIAL",
            "KOMMFORB",
            "HMANUTL",
          ])
          .optional()
          .describe(
            "Huvudmannatyp: KOMMUN, REGION, STAT, SAME (Sameskolstyrelsen), ENSKILD, SPECIAL (Specialpedagogiska skolmyndigheten), KOMMFORB (kommunalförbund), HMANUTL (utlandsskola).",
          ),
        modifiedAfter: modifiedAfterParam,
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const response = await registry(
        "/organizers",
        {
          organizer_type: args.organizerType,
          meta_modified_after: args.modifiedAfter,
        },
        LIST_TTL_MS,
      );
      const organizers: Row[] = response.data?.attributes ?? [];
      const hits = organizers.filter((organizer) =>
        matches(args.name, organizer.displayName, organizer.organizationNumber),
      );
      return {
        ...paginate(hits, args.offset, args.limit),
        extractDate: response.meta?.extractDate,
      };
    },
  );

  defineTool(
    server,
    "get_organizer",
    {
      title: "Hämta huvudman",
      description:
        "Hämtar en huvudman ur Skolenhetsregistret: namn, typ, bolagsform, kontaktuppgifter, skolformer samt koderna för huvudmannens skolenheter och avtal. " +
        "Hitta organisationsnummer med search_organizers eller i svaret från get_school_registry_unit.",
      input: {
        organizationNumber: orgNumberParam,
        searchDate: searchDateParam,
      },
      truncationHint:
        "Huvudmannen har många skolenheter. Lista dem i stället med search_school_registry och organizationNumber.",
    },
    async (args) => {
      const response = await registry(
        `/organizers/${args.organizationNumber}`,
        { search_date: args.searchDate },
      );
      const entity = unwrapEntity(response) as Row;
      const relationships = (response.data?.relationships ?? {}) as Row;
      const related = (key: string): Row[] =>
        (clean(relationships[key]?.data ?? []) as Row[]) ?? [];
      const { relationships: _omitted, ...rest } = entity;
      return {
        ...rest,
        schoolUnitCount: related("schoolunit").length,
        schoolUnits: related("schoolunit"),
        contracts: related("contract"),
      };
    },
  );

  defineTool(
    server,
    "search_education_providers",
    {
      title: "Sök utbildningsanordnare",
      description:
        "Söker utbildningsanordnare inom vuxenutbildningen (externa anordnare som bedriver komvux på entreprenad) i Skolenhetsregistret. " +
        "Kan filtreras på om anordnaren har betygsrätt. Ange educationProviderCode för att hämta en enskild anordnare med detaljer.",
      input: {
        name: z
          .string()
          .optional()
          .describe("Fritext som ska finnas i anordnarens namn."),
        gradingRights: z
          .boolean()
          .optional()
          .describe(
            "true = endast anordnare med betygsrätt, false = endast utan.",
          ),
        educationProviderCode: z
          .string()
          .regex(/^\d{8}$/, "Utbildningsanordnarkod anges med 8 siffror")
          .optional()
          .describe(
            "Hämta en enskild anordnare med fullständiga uppgifter (8 siffror). Övriga filter ignoreras.",
          ),
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      if (args.educationProviderCode) {
        return unwrapEntity(
          await registry(`/education-providers/${args.educationProviderCode}`),
        );
      }
      const response = await registry(
        "/education-providers",
        { grading_rights: args.gradingRights },
        LIST_TTL_MS,
      );
      const providers: Row[] = response.data?.attributes ?? [];
      const hits = providers.filter((provider) =>
        matches(args.name, provider.displayName, provider.organizationNumber),
      );
      return {
        ...paginate(hits, args.offset, args.limit),
        extractDate: response.meta?.extractDate,
      };
    },
  );

  defineTool(
    server,
    "search_contracts",
    {
      title: "Sök entreprenadavtal",
      description:
        "Söker avtal om entreprenad mellan huvudmän och utbildningsanordnare inom vuxenutbildningen i Skolenhetsregistret. " +
        "Visar vilka anordnare en kommun anlitar, eller vilka kommuner en anordnare har avtal med.",
      input: {
        name: z
          .string()
          .optional()
          .describe(
            "Fritext som ska finnas i huvudmannens eller anordnarens namn.",
          ),
        organizerOrganizationNumber: orgNumberParam
          .optional()
          .describe("Huvudmannens organisationsnummer (10 siffror)."),
        educationProviderOrganizationNumber: orgNumberParam
          .optional()
          .describe("Utbildningsanordnarens organisationsnummer (10 siffror)."),
        limit: limitParam,
        offset: offsetParam,
      },
    },
    async (args) => {
      const response = await registry(
        "/contracts",
        {
          organizer_organization_number: args.organizerOrganizationNumber,
          education_provider_organization_number:
            args.educationProviderOrganizationNumber,
        },
        LIST_TTL_MS,
      );
      const contracts: Row[] = response.data?.attributes ?? [];
      const hits = contracts.filter((contract) =>
        matches(
          args.name,
          contract.organizerName,
          contract.educationProviderName,
        ),
      );
      return {
        ...paginate(hits, args.offset, args.limit),
        extractDate: response.meta?.extractDate,
      };
    },
  );
}
