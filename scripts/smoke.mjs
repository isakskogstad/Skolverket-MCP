#!/usr/bin/env node

/**
 * Live smoke test: starts the built server over stdio, calls every tool
 * against Skolverket's real APIs and fails if any call errors or if a tool
 * is left untested. Run with `npm run smoke` after `npm run build`.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const client = new Client({ name: "smoke-test", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [entry],
    env: { ...process.env, LOG_LEVEL: "error" },
  }),
);

const failures = [];
const called = new Set();

async function call(name, args = {}, check = () => true) {
  called.add(name);
  const started = Date.now();
  let data;
  try {
    const result = await client.callTool({ name, arguments: args });
    const text = result.content?.[0]?.text ?? "";
    if (result.isError) throw new Error(text.slice(0, 200));
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        `svaret är inte giltig JSON (${text.length} tecken, avkortat?)`,
      );
    }
    if (!check(data))
      throw new Error(
        `oväntat innehåll: ${text.slice(0, 200).replace(/\s+/g, " ")}`,
      );
    console.log(
      `ok    ${name.padEnd(36)} ${String(text.length).padStart(6)} tecken ${String(Date.now() - started).padStart(5)} ms  ${JSON.stringify(args)}`,
    );
  } catch (error) {
    failures.push(name);
    console.log(
      `FEL   ${name.padEnd(36)} ${JSON.stringify(args)}\n      ${error.message}`,
    );
  }
  return data;
}

const { tools } = await client.listTools();
console.log(`${tools.length} verktyg registrerade\n`);

// --- Läroplansdata -------------------------------------------------------
await call(
  "search_subjects",
  { query: "matematik", schooltype: "GY", includeCourses: true },
  (d) => d.total > 0 && d.items[0].courses,
);
await call(
  "get_subject",
  { code: "GRGRMAT01" },
  (d) => d.code === "GRGRMAT01" && !/<p>/.test(JSON.stringify(d)),
);
await call(
  "search_courses",
  { subjectCode: "MAT", schooltype: "GY" },
  (d) => d.total > 5 && d.items.every((c) => c.subjectCode === "MAT"),
);
await call("get_course", { code: "MATMAT01c" }, (d) =>
  /Matematik 1c/.test(d.name),
);
await call(
  "search_programs",
  { query: "naturvetenskap", schooltype: "GY" },
  (d) => d.items.some((p) => p.code === "NA25"),
);
await call("get_program", { code: "NA25" }, (d) => d.code === "NA25");
await call("list_curriculums", {}, (d) =>
  d.items.some((c) => c.code === "LGR22"),
);
await call(
  "get_curriculum",
  { code: "LGR22" },
  (d) => d.sectionCount > 0 && d.sections[0].heading,
);
await call(
  "get_curriculum",
  { code: "LGR22", sectionIndex: 0 },
  (d) => d.section.content.length > 500,
);
await call(
  "get_syllabus_versions",
  { type: "subject", code: "GRGRMAT01" },
  (d) => d.total > 1 && d.versions[0].version,
);
await call("get_syllabus_reference_data", { kind: "school_types" }, (d) =>
  d.items.some((t) => t.code === "GY"),
);
await call(
  "get_syllabus_reference_data",
  { kind: "types_of_syllabus" },
  (d) => d.total > 5,
);
await call(
  "get_syllabus_reference_data",
  { kind: "subject_and_course_codes", query: "MATMAT" },
  (d) => d.total > 0,
);
await call(
  "get_syllabus_reference_data",
  { kind: "study_path_codes", query: "NA25", schooltype: "GY" },
  (d) => d.total > 0,
);

// --- Skolor och utbildningar ---------------------------------------------
const area = await call(
  "get_education_reference_data",
  { kind: "geographical_areas", query: "Stockholm", areaType: "MUNICIPALITY" },
  (d) => d.items.some((a) => a.code === "0180"),
);
for (const kind of [
  "school_types",
  "principal_organizer_types",
  "programs",
  "program_variants_gy",
  "adult_school_types",
  "adult_education_areas",
  "instruction_languages",
  "distance_study_types",
]) {
  await call(
    "get_education_reference_data",
    { kind },
    (d) => d.kind === kind && JSON.stringify(d).length > 60,
  );
}
const areaCode = area?.items?.[0]?.code ?? "0180";

const grSearch = await call(
  "search_school_units",
  {
    typeOfSchooling: "gr",
    geographicalAreaCode: areaCode,
    schoolYears: "9",
    size: 5,
  },
  (d) => d.items.length > 0 && d.page.totalElements > 0,
);
const gySearch = await call(
  "search_school_units",
  { typeOfSchooling: "gy", geographicalAreaCode: areaCode, size: 5 },
  (d) => d.items.length > 0,
);
await call(
  "search_school_units",
  {
    latitude: 59.3293,
    longitude: 18.0686,
    distanceKm: 2,
    typeOfSchooling: "gr",
  },
  (d) => d.items.length > 0,
);
const gr = grSearch?.items?.[0]?.code ?? "44673074";
const gy = gySearch?.items?.[0]?.code ?? "48555205";

await call(
  "get_school_unit",
  { schoolUnitCode: gr },
  (d) => d.code === gr && d.name,
);
await call("get_school_unit_statistics", { schoolUnitCode: gr }, (d) =>
  d.availableTypesOfSchooling.includes("gr"),
);
await call(
  "get_school_unit_statistics",
  { schoolUnitCode: gr, typeOfSchooling: "gr" },
  (d) => d.schoolUnit === gr,
);
await call(
  "get_school_unit_statistics",
  { schoolUnitCode: gy, typeOfSchooling: "gy" },
  (d) => Array.isArray(d.programMetrics),
);
const surveys = await call(
  "get_school_unit_survey",
  { schoolUnitCode: gr },
  (d) => Array.isArray(d.availableSurveys),
);
if (surveys?.availableSurveys?.length) {
  await call(
    "get_school_unit_survey",
    { schoolUnitCode: gr, survey: surveys.availableSurveys[0] },
    (d) => typeof d === "object",
  );
}
await call("get_school_unit_documents", { schoolUnitCode: gr }, (d) =>
  Array.isArray(d),
);
const events = await call(
  "get_school_unit_education_events",
  { schoolUnitCode: gy },
  (d) => typeof d === "object",
);
const program = events?.gy?.[0]?.studyPathCode ?? "EK25";
await call(
  "get_secondary_school_admission",
  { programs: [{ schoolUnitCode: gy, studyPathCode: program }] },
  (d) => Array.isArray(d) && d.length === 1,
);
await call(
  "search_education_events",
  { studyPathCode: "NA25", geographicalAreaCode: "1280" },
  (d) => d.items.length > 0 && d.items[0].schoolUnitCode,
);
await call(
  "search_education_events",
  { studyPathCode: "NA25", countOnly: true },
  (d) => d.count > 10,
);
await call(
  "calculate_distance_to_school_unit",
  { schoolUnitCode: gr, latitude: 59.3293, longitude: 18.0686 },
  (d) => JSON.stringify(d).length > 2,
);
await call(
  "get_national_statistics",
  { typeOfSchooling: "gr" },
  (d) => d.certifiedTeachersQuota,
);
await call(
  "get_national_statistics",
  { typeOfSchooling: "gy", programCode: "NA25" },
  (d) => d.programCode === "NA25",
);
await call(
  "get_salsa_statistics",
  { geographicalAreaCode: areaCode, limit: 5 },
  (d) => d.total > 5 && d.items.length === 5,
);
const salsaCode = (
  await call(
    "get_salsa_statistics",
    { name: "skolan", limit: 1 },
    (d) => d.items.length === 1,
  )
)?.items?.[0]?.schoolUnitCode;
if (salsaCode)
  await call("get_salsa_statistics", { schoolUnitCode: salsaCode }, (d) =>
    JSON.stringify(d).includes(salsaCode),
  );
const adult = await call(
  "search_adult_education",
  { searchTerm: "programmering", distance: true, size: 3 },
  (d) => d.items.length > 0 && d.items[0].educationEventId,
);
await call(
  "search_adult_education",
  { typeOfSchool: "yh", countOnly: true },
  (d) => d.count > 100,
);
if (adult?.items?.[0])
  await call(
    "get_adult_education_event",
    { id: adult.items[0].educationEventId },
    (d) => d.educationEventId,
  );

// --- Skolenhetsregistret --------------------------------------------------
await call(
  "search_school_registry",
  { municipalityCode: areaCode, schoolType: "GY", status: "AKTIV", limit: 5 },
  (d) => d.total > 10 && d.items[0].schoolUnitCode,
);
await call(
  "search_school_registry",
  { name: "vasaskolan", status: "UPPHORT" },
  (d) => d.total >= 0,
);
const unit = await call(
  "get_school_registry_unit",
  { schoolUnitCode: gr },
  (d) => d.schoolUnitCode === gr && d.status,
);
await call(
  "search_organizers",
  { name: "stockholms kommun" },
  (d) => d.total > 0,
);
const org = unit?.included?.organizationNumber ?? "2120000142";
await call(
  "get_organizer",
  { organizationNumber: org },
  (d) => d.organizationNumber === org && d.schoolUnitCount > 0,
);
const providers = await call(
  "search_education_providers",
  { gradingRights: true, limit: 3 },
  (d) => d.total > 0,
);
if (providers?.items?.[0]) {
  await call(
    "search_education_providers",
    { educationProviderCode: providers.items[0].educationProviderCode },
    (d) => d.displayName || d.educationProviderCode,
  );
}
await call("search_contracts", { limit: 3 }, (d) => d.total > 0);

// --- Diagnostik -----------------------------------------------------------
await call("health_check", {}, (d) => d.status === "ok");

// A deliberately invalid call must come back as a readable error, not a crash.
const invalid = await client.callTool({
  name: "get_school_unit",
  arguments: { schoolUnitCode: "abc" },
});
if (!invalid.isError)
  failures.push("validering (ogiltig skolenhetskod accepterades)");
const missing = await client.callTool({
  name: "get_course",
  arguments: { code: "FINNSINTE99" },
});
if (!missing.isError)
  failures.push("felhantering (okänd kurskod gav inget fel)");

const { prompts } = await client.listPrompts();
const { resources } = await client.listResources();
for (const resource of resources) {
  try {
    const read = await client.readResource({ uri: resource.uri });
    JSON.parse(read.contents[0].text);
    console.log(`ok    resurs ${resource.uri}`);
  } catch (error) {
    failures.push(`resurs ${resource.uri}`);
    console.log(`FEL   resurs ${resource.uri}: ${error.message}`);
  }
}

const untested = tools
  .map((tool) => tool.name)
  .filter((name) => !called.has(name));
await client.close();

console.log(
  `\n${tools.length} verktyg, ${prompts.length} promptmallar, ${resources.length} resurser`,
);
if (untested.length) console.log(`Otestade verktyg: ${untested.join(", ")}`);
if (failures.length) console.log(`Misslyckade: ${failures.join(", ")}`);
if (failures.length || untested.length) process.exit(1);
console.log("Alla verktyg svarade korrekt.");
