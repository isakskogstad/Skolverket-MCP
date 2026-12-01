/**
 * Prompt templates for common workflows. Clients expose them as slash
 * commands or menu entries; each one tells the model which tools to chain.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

function userPrompt(text: string) {
  return {
    messages: [
      { role: "user" as const, content: { type: "text" as const, text } },
    ],
  };
}

export function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    "analysera_kurs",
    {
      title: "Analysera en kurs",
      description:
        "Går igenom en kurs eller nivå: centralt innehåll, betygskriterier och progression.",
      argsSchema: {
        kurs: z
          .string()
          .describe(
            'Kursens namn eller kod, t.ex. "Matematik 1c" eller "MATMAT01c".',
          ),
      },
    },
    ({ kurs }) =>
      userPrompt(
        `Analysera kursen "${kurs}" med hjälp av Skolverkets läroplansdata.\n\n` +
          "1. Om jag angav ett namn: hitta kurskoden med search_courses. Finns kursen både i Gy11 och som nivå i Gy25, säg det och fråga vilken jag menar om det inte framgår.\n" +
          "2. Hämta kursen med get_course.\n" +
          "3. Sammanfatta det centrala innehållet i punktform.\n" +
          "4. Förklara skillnaden mellan betygskriterierna för E, C och A med konkreta exempel.\n" +
          "5. Avsluta med vilka förkunskaper kursen bygger på och vad den leder vidare till.\n\n" +
          "Citera Skolverkets formuleringar ordagrant där det är viktigt och ange kurskod och version.",
      ),
  );

  server.registerPrompt(
    "jamfor_skolor",
    {
      title: "Jämför skolor",
      description:
        "Jämför två eller flera skolor utifrån statistik, skolenkät och rikssnitt.",
      argsSchema: {
        skolor: z
          .string()
          .describe(
            'Skolornas namn, kommaseparerade, t.ex. "Vasaskolan, Engelbrektsskolan".',
          ),
        kommun: z
          .string()
          .optional()
          .describe("Kommun, om skolnamnen inte är unika."),
      },
    },
    ({ skolor, kommun }) =>
      userPrompt(
        `Jämför skolorna: ${skolor}${kommun ? ` (i ${kommun})` : ""}.\n\n` +
          `1. ${kommun ? `Slå upp kommunkoden för ${kommun} med get_education_reference_data (kind="geographical_areas"). ` : ""}Hitta varje skolas skolenhetskod med search_school_units. Fråga mig om ett namn ger flera träffar.\n` +
          "2. Hämta statistik med get_school_unit_statistics för den skolform som är relevant (gr eller gy).\n" +
          "3. Hämta motsvarande rikssnitt med get_national_statistics.\n" +
          "4. Hämta elevenkäten med get_school_unit_survey (pupilsgr eller pupilsgy) om den finns.\n" +
          "5. För grundskolor: hämta även get_salsa_statistics så att resultaten kan sättas i relation till elevsammansättningen.\n\n" +
          "Redovisa i en tabell med senaste läsår, markera tydligt när värden saknas eller är sekretessprickade, och dra inga slutsatser som underlaget inte bär.",
      ),
  );

  server.registerPrompt(
    "hitta_gymnasieutbildning",
    {
      title: "Hitta gymnasieutbildning",
      description:
        "Hittar skolor som erbjuder ett gymnasieprogram i en kommun, med antagningspoäng.",
      argsSchema: {
        program: z
          .string()
          .describe('Program, t.ex. "Naturvetenskapsprogrammet" eller "NA25".'),
        kommun: z.string().describe('Kommun eller län, t.ex. "Malmö".'),
      },
    },
    ({ program, kommun }) =>
      userPrompt(
        `Vilka skolor erbjuder ${program} i ${kommun}?\n\n` +
          '1. Slå upp områdeskoden med get_education_reference_data (kind="geographical_areas", query=kommunens namn).\n' +
          '2. Om jag angav programmets namn: hitta programkoden med get_education_reference_data (kind="programs"). Gy25-program har koder som slutar på 25.\n' +
          "3. Sök med search_education_events (studyPathCode + geographicalAreaCode). Bläddra om det finns fler sidor.\n" +
          "4. Presentera skolorna i en tabell: skola, huvudman, inriktningar, lägsta och genomsnittlig antagningspoäng.\n" +
          "5. Erbjud att hämta statistik för de skolor jag är intresserad av.",
      ),
  );

  server.registerPrompt(
    "hitta_vuxenutbildning",
    {
      title: "Hitta vuxenutbildning",
      description:
        "Söker komvux-, sfi- och yrkeshögskoleutbildningar utifrån ämne och ort.",
      argsSchema: {
        amne: z
          .string()
          .describe('Vad utbildningen ska handla om, t.ex. "programmering".'),
        ort: z
          .string()
          .optional()
          .describe("Ort eller kommun. Utelämna för hela landet."),
        distans: z
          .string()
          .optional()
          .describe('"ja" för endast distansutbildningar.'),
      },
    },
    ({ amne, ort, distans }) =>
      userPrompt(
        `Hitta vuxenutbildningar inom "${amne}"${ort ? ` i ${ort}` : ""}${distans?.toLowerCase().startsWith("j") ? " på distans" : ""}.\n\n` +
          "1. Sök med search_adult_education (searchTerm, town/municipality, distance). Börja med countOnly om sökningen kan bli bred.\n" +
          "2. Visa träffarna i en tabell: utbildning, anordnare, utbildningsform, ort, studietakt, start.\n" +
          "3. Hämta detaljer med get_adult_education_event för de tre mest relevanta och sammanfatta behörighetskrav och innehåll.\n" +
          "4. Föreslå hur sökningen kan smalnas av eller breddas.",
      ),
  );

  server.registerPrompt(
    "planera_undervisning",
    {
      title: "Planera undervisning",
      description:
        "Tar fram ett planeringsunderlag för en kurs eller ett ämne utifrån styrdokumenten.",
      argsSchema: {
        kurs: z
          .string()
          .describe(
            'Kurs eller ämne, t.ex. "Svenska 1" eller "Matematik årskurs 7–9".',
          ),
        veckor: z.string().optional().describe("Antal undervisningsveckor."),
      },
    },
    ({ kurs, veckor }) =>
      userPrompt(
        `Hjälp mig planera undervisningen i ${kurs}${veckor ? ` över ${veckor} veckor` : ""}.\n\n` +
          "1. Hitta rätt styrdokument: search_courses för gymnasiekurser/nivåer, search_subjects för grundskolans ämnen.\n" +
          "2. Hämta texten med get_course eller get_subject.\n" +
          "3. Dela upp det centrala innehållet i arbetsområden och föreslå en tidsplan.\n" +
          "4. Koppla varje arbetsområde till betygskriterierna och föreslå bedömningstillfällen.\n\n" +
          "Utgå enbart från det som faktiskt står i styrdokumentet och ange kod och version.",
      ),
  );
}
