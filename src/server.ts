/**
 * Builds the MCP server. Shared by the stdio and HTTP entry points, so both
 * transports always expose exactly the same tools, prompts and resources.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SERVER_NAME, SERVER_VERSION } from "./config.js";
import { registerPrompts } from "./prompts.js";
import { registerResources } from "./resources.js";
import { registerHealthTool } from "./tools/health.js";
import { registerPlannedEducationTools } from "./tools/planned-educations.js";
import { registerSchoolRegistryTools } from "./tools/school-registry.js";
import { registerSyllabusTools } from "./tools/syllabus.js";

const INSTRUCTIONS = `Den här servern ger läsåtkomst till Skolverkets öppna data. Allt hämtas live från Skolverkets API:er.

Tre områden:
- Läroplansdata (search_subjects, search_courses, search_programs, list_curriculums, get_*): styrdokumentens text, dvs. centralt innehåll, betygskriterier, examensmål och läroplaner.
- Skolor och utbildningar (search_school_units, get_school_unit_*, search_education_events, search_adult_education, get_national_statistics, get_salsa_statistics): aktiva skolor med statistik, skolenkät, dokument, gymnasie- och vuxenutbildningar.
- Skolenhetsregistret (search_school_registry, get_school_registry_unit, search_organizers, get_organizer): det officiella registret, inklusive upphörda skolenheter och huvudmän.

Arbetsgång:
- Sök först, hämta sedan. Sökverktygen ger de koder som get-verktygen behöver.
- Skolor identifieras med en skolenhetskod på 8 siffror. Kommuner och län anges med kod (kommun 4 siffror, län 2 siffror), som slås upp med get_education_reference_data kind="geographical_areas".
- Gymnasieskolan har två parallella system: Gy11 (program som NA och kurser som MATMAT01c, gäller elever som började före hösten 2025) och Gy25 (program som NA25 och ämnen med nivåer, t.ex. MATE1C00X). Fråga användaren vilket som avses om det inte framgår.
- Statistikvärden kommer som text med svenskt decimalkomma. "." eller ".." betyder att uppgift saknas eller är sekretessprickad; redovisa det som saknat, inte som noll.
- Ange alltid vilken skola, kod och vilket läsår uppgifterna avser.`;

export function createServer(): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, title: "Skolverket", version: SERVER_VERSION },
    { instructions: INSTRUCTIONS },
  );

  registerSyllabusTools(server);
  registerPlannedEducationTools(server);
  registerSchoolRegistryTools(server);
  registerHealthTool(server);
  registerPrompts(server);
  registerResources(server);

  return server;
}
