# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.0.0] - 2026-12-01

Version 3 är en omskrivning från grunden. Servern i 2.x startade, men fungerade i praktiken inte i moderna MCP-klienter: verktygslistan innehöll ogiltiga scheman och många verktyg hade parametrar som Skolverkets API:er aldrig har haft. Den här versionen är byggd och testad mot API:ernas faktiska specifikationer.

**Uppgraderar du från 2.x?** Verktygen har bytt namn, se [översättningstabellen](#migrering-från-2x) nedan. Ta bort den gamla servern i din klient och lägg till den på nytt enligt README.

### Rättat

- **Verktygen gick inte att ladda** ([#6](https://github.com/isakskogstad/Skolverket-MCP/issues/6)). Zod-objekt skickades ut som om de vore JSON Schema, för samtliga 87 verktyg och inte bara `health_check`. Klienter som validerar scheman avvisade hela listan, och övriga fick 118 kB intern Zod-data utan användbar parameterinformation. Verktygen registreras nu med MCP SDK:ns `registerTool`, som genererar korrekt JSON Schema och validerar anropen.
- **Parametrar som inte finns hos Skolverket.** Filter som `municipality`, `county`, `status`, `schoolYear`, `surveyYear`, `subject`, `grade` och `subjectCode` skickades till endpoints som ignorerar eller saknar dem, så filtreringen hade ingen effekt. Alla parametrar är nu hämtade ur API:ernas OpenAPI-specifikationer.
- **Tomma svar på grund av fel fältnamn.** `get_types_of_syllabus` och `get_study_path_codes` läste fält som inte finns i svaret och returnerade alltid tomma listor.
- **Fel exempelkoder.** Dokumentationen hänvisade till läroplanerna `LGR11` och `GY11`, som inte finns i API:et. Rätt koder är till exempel `LGR22`, `LGY2025` och `GY2011`.
- **Rikssnitt för gymnasiet** kräver programkod (`NA25`), vilket tidigare saknades och gav 404.
- **Koordinatsökning** misslyckades eftersom API:et kräver minst fyra decimaler. Koordinater formateras nu korrekt.
- **Tre olika versionsnummer** (2.1.3, 2.5.0 och 2.7.0) rapporterades på olika ställen. Versionen läses nu från `package.json`.
- **Loggfiler skrevs i installationsmappen**, vilket kraschar när paketet ligger i en skrivskyddad katalog. Servern loggar nu enbart till stderr.
- **README:n beskrev 41 verktyg** medan koden hade 87, och visade en märkning om publicering i MCP-registret trots att paketet varken finns där eller på npm.
- **Två filer med samma namn** i `images/` (olika Unicode-normalisering) gjorde att repot inte gick att klona rent på macOS och Windows.

### Ändrat

- **87 verktyg har blivit 31.** Varianter per skolform och format har slagits ihop till verktyg med parametrar, till exempel ersätter `get_school_unit_statistics` med `typeOfSchooling` fem separata verktyg. Verktygslistan krymper från 118 kB till 40 kB, vilket sparar utrymme i modellens kontext.
- **Planned Educations API v4 används genomgående** i stället för en blandning av v3 och v4.
- **Skolenhetsregistret filtreras hos Skolverket** på kommun, skolform, status och huvudman, i stället för att ladda ner hela registret (cirka 1 MB) och filtrera lokalt.
- **Svaren är anpassade för språkmodeller.** HTML i styrdokumenten görs om till ren text, HAL-länkar och tomma fält tas bort, och stora listor sidindelas med `limit`/`offset`. Svar över 60 000 tecken kortas av med ett tydligt besked.
- **En gemensam serverdefinition** för stdio och HTTP. Tidigare fanns tre separata implementationer med olika uppsättningar verktyg.
- **HTTP-läget** använder Streamable HTTP i tillståndslöst läge, binder till `127.0.0.1` som standard och har skydd mot DNS-rebinding. Den äldre SSE-servern och den inbäddade dokumentationssidan är borttagna.
- **Färre beroenden.** `axios`, `axios-retry`, `p-limit`, `uuid` och `winston` är ersatta av Nodes inbyggda `fetch` och cirka 150 rader egen kod. Kvar är MCP SDK, Zod, Express och cors.
- **Uppdaterade beroenden:** MCP SDK 1.20 → 1.32, Zod 3 → 4, Vitest 4 → 5. `npm audit` visar 0 sårbarheter (tidigare 21, varav 3 kritiska).
- **Node.js 20 eller senare** krävs (tidigare 18, som inte längre underhålls).
- **Källkoden har krympt** från cirka 7 200 till cirka 1 700 rader.

### Tillagt

- **Fritextsökning** i ämnen, kurser, program och kodlistor. Syllabus API saknar egen sökning, så servern filtrerar på namn och kod.
- **Stöd för Gy25.** Beskrivningar och instruktioner förklarar skillnaden mellan Gy11 (`NA`, `MATMAT01c`) och Gy25 (`NA25`, ämnen med nivåer).
- **Nya verktyg för Skolenhetsregistret:** `search_organizers`, `get_organizer`, `search_education_providers` och `search_contracts`.
- **`get_secondary_school_admission`:** antagningspoäng och elevantal för flera skolor och program i ett anrop.
- **`get_curriculum` med innehållsförteckning,** så att en läroplan kan läsas avsnitt för avsnitt.
- **Sökning nära en plats** i `search_school_units` och `search_education_events`.
- **Serverinstruktioner** som förklarar arbetsgången för modellen: sök först, hämta sedan, och hur koder slås upp.
- **Verktygsannotationer** (`readOnlyHint` med flera), så att klienter vet att verktygen bara läser data.
- **Installation med ett kommando:** `npx -y github:isakskogstad/Skolverket-MCP`.
- **Flaggorna `--http`, `--version` och `--help`.**
- **Tester:** enhetstester utan nätverk, bland annat ett regressionstest för #6, och `npm run smoke` som anropar samtliga verktyg mot Skolverkets riktiga API:er.
- **CI:** bygge och tester på Node 20, 22 och 24 vid varje ändring, samt ett veckovis röktest som upptäcker om Skolverket ändrar sina API:er.
- **`docs/TOOLS.md`** genereras från koden, och ett test säkerställer att dokumentationen stämmer med verktygen.
- **`Dockerfile`** för drift i HTTP-läge.
- **Publik fjärrserver** på `https://skolverket-mcp-free.onrender.com/mcp` för ChatGPT, Claude och andra klienter som ansluter via webbadress.
- **`render.yaml`** för drift som fjärrserver på Renders kostnadsfria nivå, med valfri begränsning av anropstakten (`RATE_LIMIT_PER_MINUTE`).
- **Ny README** med stegvisa instruktioner för Claude Code och Codex.

### Borttaget

- Stödet för API-nyckel (`SKOLVERKET_API_KEY`) och mock-läget (`SKOLVERKET_ENABLE_MOCK`). API:erna är öppna, och mock-läget var aldrig implementerat.
- Det nattliga arbetsflödet för typgenerering, vars tester inte kontrollerade något.
- `REFACTOR_PROPOSAL.md`, inaktuella filer i `docs/` och `public/`.

### Migrering från 2.x

| Verktyg i 2.x | Verktyg i 3.0 |
| --- | --- |
| `search_subjects`, `search_courses`, `search_programs` | Samma namn, nu med `query` för fritext |
| `get_subject_details`, `get_course_details`, `get_program_details`, `get_curriculum_details` | `get_subject`, `get_course`, `get_program`, `get_curriculum` |
| `get_subject_versions`, `get_course_versions`, `get_program_versions`, `get_curriculum_versions` | `get_syllabus_versions` med `type` |
| `search_curriculums` | `list_curriculums` |
| `get_school_types`, `get_types_of_syllabus`, `get_subject_and_course_codes`, `get_study_path_codes` | `get_syllabus_reference_data` med `kind` |
| `search_school_units`, `get_school_units_by_status`, `search_school_units_by_name` (Skolenhetsregistret) | `search_school_registry` |
| `get_school_unit_details` (Skolenhetsregistret) | `get_school_registry_unit` |
| `search_school_units_v4`, `search_compact_school_units_v4` | `search_school_units` |
| `get_school_unit_details_v4` | `get_school_unit` |
| `get_school_unit_statistics_fsk/gr/gran/gy/gyan`, `get_school_unit_statistics_links` | `get_school_unit_statistics` med `typeOfSchooling` |
| `get_school_unit_survey_nested/flat` och de nio enkätverktygen per målgrupp | `get_school_unit_survey` med `survey` |
| `get_school_unit_documents`, `get_school_unit_documents_by_type` | `get_school_unit_documents` |
| `get_school_unit_education_events`, `..._compact_...`, `..._by_study_path` | `get_school_unit_education_events` |
| `search_education_events`, `search_education_events_v4`, `search_compact_education_events_v4`, `count_education_events_v4` | `search_education_events` (`countOnly` för antal) |
| `get_secondary_school_units_v4` | `get_secondary_school_admission` |
| `get_national_statistics`, `get_national_statistics_*`, `get_program_statistics*` | `get_national_statistics` |
| `get_salsa_statistics`, `get_salsa_statistics_gr/gran`, `get_all_schools_salsa_statistics`, `get_school_unit_salsa_statistics` | `get_salsa_statistics` |
| `search_adult_education`, `filter_adult_education_by_distance`, `filter_adult_education_by_pace`, `count_adult_education_events_v4` | `search_adult_education` (`countOnly` för antal) |
| `get_adult_education_details` | `get_adult_education_event` |
| `calculate_distance_from_school_unit` | `calculate_distance_to_school_unit` |
| `get_education_areas`, `get_directions`, `get_adult_education_areas_v4` och alla `get_*_v4`-stödverktyg | `get_education_reference_data` med `kind` |
| `get_api_info`, `get_api_info_v4` | `health_check` |

Promptmallarna heter nu `analysera_kurs`, `jamfor_skolor`, `hitta_gymnasieutbildning`, `hitta_vuxenutbildning` och `planera_undervisning`.

## [2.7.0] - 2025-01-23

### Added - Utökad Planned Educations funktionalitet (+13 verktyg)
Implementerat kritiska verktyg från Planned Educations API för gymnasieutbildningar, statistik och dokument:

**Fas 1: Core Expansion (6 verktyg)**
- `search_education_events` - Sök gymnasieutbildningar med omfattande filter
- `count_education_events` - Räkna matchande gymnasieutbildningar
- `count_adult_education_events` - Räkna vuxenutbildningar
- `get_adult_education_areas_v4` - Utbildningsområden och inriktningar
- `search_school_units_v4` - Utökad skolenhetssökning med fler filter
- `get_school_unit_education_events` - Alla utbildningar för en specifik skola

**Fas 2: Support Data (3 verktyg)**
- `get_school_types_v4` - Alla skoltyper med beskrivningar
- `get_geographical_areas_v4` - Län och kommuner
- `get_programs_v4` - Gymnasieprogram med inriktningar

**Fas 3: Advanced (4 verktyg)**
- `get_school_unit_documents` - Skolinspektionens rapporter och dokument
- `get_school_unit_statistics` - Statistik per skolenhet (meta-tool för fsk/gr/gran/gy/gyan)
- `get_national_statistics` - Nationell statistik (meta-tool)
- `get_program_statistics` - Programstatistik (meta-tool)

### Fixed - Response-storleksbegränsningar
Åtgärdat problem med stora MCP-responses som kunde överbelasta context:
- Lagt till `limit` parameter på `search_subjects` (default: 50, max: 200)
- Lagt till `limit` parameter på `search_courses` (default: 50, max: 200)
- Lagt till `limit` parameter på `search_programs` (default: 100, max: 200)
- Alla nya verktyg har inbyggda response-begränsningar
- Beskrivningar trunkerade till 150 tecken (från 200)

### Changed
- Uppdaterat antal verktyg från 28 till **41 verktyg**
- Förbättrade felmeddelanden med användbara tips
- Tydligare progress-information när resultat begränsas

## [2.6.0] - 2025-01-23

### Changed - Korrekt verktygsdokumentation
Korrigerad dokumentation från felaktig siffra "107 verktyg" till faktiska **28 verktyg**:
- 17 Syllabus API verktyg
- 4 School Units verktyg
- 6 Planned Educations verktyg
- 1 Health check verktyg

## [2.5.1] - 2025-01-23

### Added - Ytterligare verktyg (arkiverat)

**Nya kritiska endpoints:**
- `get_adult_education_areas_v4` - Utbildningsområden och inriktningar för vuxenutbildning
- `get_api_info_v4` - API metadata och versionsinformation för v4
- `search_compact_school_units_v4` - Kompakt skolenhetslista med koordinater (WGS84/SWEREF99)
- `get_secondary_school_units_v4` - Sekundära skolenheter (filialer och underenheter)

**SALSA-statistik endpoints:**
- `get_all_schools_salsa_statistics` - SALSA-resultat för alla skolor i Sverige
- `get_school_unit_salsa_statistics` - SALSA-resultat för specifik skolenhet över tid

**Förbättrad filtrering:**
- `get_school_unit_documents_by_type` - Dokument filtrerat på skolform (fsk/gr/gran/gy/gyan)
- `get_school_unit_education_events_by_study_path` - Utbildningstillfällen per studieväg/program

**11 specialiserade survey-endpoints:**
Nested format (vårdnadshavare):
- `get_school_unit_nested_survey_custodians_fsk` - Förskoleklass
- `get_school_unit_nested_survey_custodians_gr` - Grundskola
- `get_school_unit_nested_survey_custodians_gran` - Grundsärskola

Nested format (elever):
- `get_school_unit_nested_survey_pupils_gy` - Gymnasium

Flat format (vårdnadshavare):
- `get_school_unit_flat_survey_custodians_fsk` - Förskoleklass
- `get_school_unit_flat_survey_custodians_gr` - Grundskola
- `get_school_unit_flat_survey_custodians_gran` - Grundsärskola

Flat format (elever):
- `get_school_unit_flat_survey_pupils_gr` - Grundskola
- `get_school_unit_flat_survey_pupils_gy` - Gymnasium

### Enhanced
- **programCode parameter** tillagd för `get_national_statistics_gy` - Möjliggör statistik per gymnasieprogram
- **19 nya API-klient metoder** i `PlannedEducationApiClient`
- **9 nya TypeScript interfaces** för response-typer

### Technical
- Nya verktyg i:
  - `/src/tools/planned-education/v4-new-endpoints.ts` - 8 kritiska endpoints
  - `/src/tools/planned-education/v4-survey-endpoints.ts` - 11 survey-endpoints
- Nya TypeScript types i `/src/types/planned-education.ts`:
  - `AdultEducationAreasResponse`, `ApiInfoV4Response`, `CompactSchoolUnitsV4Response`
  - `SecondarySchoolUnitsResponse`, `AllSchoolsSALSAResponse`, `SchoolUnitSALSAResponse`
  - `DocumentsByTypeResponse`, `EducationEventsByStudyPathResponse`, `SurveyByCategoryResponse`
- API-täckning ökning: **~85% → ~98%** av Planned Educations API v4
- Totalt antal verktyg: **88 → 107** (+19 verktyg)

### Statistics
- **Före:** 88 verktyg, ~30 av 48 v4 endpoints (~63% endpoint-täckning)
- **Efter:** 107 verktyg, ~46 av 48 v4 endpoints (~96% endpoint-täckning)
- **Användarvärde:** ~85% → ~98% täckning (viktad efter användningsfrekvens)
- **Saknas nu:** 2 endpoints (båda nischade, låg användning)

## [2.5.0] - 2025-01-22

### Added
- **Meta-verktyg för konsolidering** - 6 nya meta-verktyg som konsoliderar 18 tidigare verktyg:
  - `get_national_statistics` - Konsoliderar 5 verktyg (fsk, gr, gran, gy, gyan) → välj skoltyp som parameter
  - `get_salsa_statistics` - Konsoliderar 2 verktyg (gr, gran) → välj skoltyp som parameter
  - `get_program_statistics` - Konsoliderar 2 verktyg (gy, gyan) → välj skoltyp som parameter
  - `get_school_unit_statistics` - Konsoliderar 5 verktyg (fsk, gr, gran, gy, gyan) → välj skoltyp som parameter
  - `get_school_unit_survey` - Konsoliderar 2 verktyg (nested, flat) → välj format som parameter
  - `search_education_events` - Konsoliderar 2 verktyg (full, compact) → välj format som parameter

### Improved
- **Reducerat antal verktyg** - Från 64 till 52 verktyg (18 konsoliderade till 6 meta-verktyg)
- **Enklare användning för LLMs** - Välj skoltyp/format som parameter istället för att hitta rätt verktyg
- **Mindre kognitiv belastning** - Färre verktyg att navigera mellan och förstå
- **Bättre discoverability** - Meta-verktyg har tydliga beskrivningar om vilka verktyg de ersätter
- **Fullständig bakåtkompabilitet** - Alla 18 ursprungliga verktyg fungerar fortfarande som tidigare

### Technical
- Nya meta-verktyg i:
  - `/src/tools/planned-education/meta-statistics.ts` - Statistik meta-verktyg
  - `/src/tools/school-units/meta-tools.ts` - Skolenhets meta-verktyg
- Routing baserat på skoltyp/format parameter till befintliga implementationer
- Inga breaking changes - alla gamla verktyg behålls för bakåtkompabilitet
- Total reduktion: 64 verktyg → 52 verktyg (sparar 12 verktygsplatser)

## [2.4.0] - 2025-01-22

### Added
- **Comprehensive Tool Descriptions** - Alla 64 verktyg har nu utökade beskrivningar med:
  - ANVÄNDNINGSFALL - Konkreta use cases för varje verktyg
  - EXEMPEL - Praktiska exempel med riktiga parametervärden
  - RELATERADE VERKTYG - Cross-references till kompletterande verktyg
  - RETURNERAR - Detaljerad information om vad verktyget returnerar
  - TIPS/VIKTIGT - Användbara tips och viktiga noteringar
- **Intelligent Parameter Validation** - Nya validerings-utilities:
  - Skolenhetskod validation (8 siffror)
  - Läsår format validation (YYYY/YYYY)
  - Skoltyp enum validation
  - Koordinat validation för GPS-positioner
  - Pagination validation (page, size)
  - Survey year validation
  - Status validation
- **Smart Caching System** - In-memory cache med TTL för bättre prestanda:
  - Support data: 24h cache (skoltyper, geografiska områden, program, etc.)
  - Statistics: 1h cache (nationell statistik, SALSA, program-statistik)
  - School units: 30min cache (skolenheter, detaljer)
  - Surveys: 4h cache (enkätdata)
  - Automatisk cleanup av expired entries var 5:e minut
- **Enhanced Error Messages** - Förbättrade felmeddelanden med:
  - Kontextuell information om vad som gick fel
  - Användbara förslag på hur man fixar problemet
  - Transform av API-fel till begripliga svenska meddelanden

### Improved
- **LLM Discoverability** - Verktyg är nu mycket lättare för LLMs att upptäcka och använda korrekt
- **User Experience** - Tydligare felmeddelanden och bättre vägledning
- **Performance** - Färre API-anrop tack vare smart caching av referensdata
- **Developer Experience** - Validering fångar fel tidigt innan API-anrop görs

### Technical
- Nya utilities:
  - `/src/utils/validation.ts` - Parameter validation och error transformation
  - `/src/utils/cache.ts` - In-memory TTL cache implementation
- Uppdaterade v4-verktyg med validation och caching
- Inga breaking changes - fullt bakåtkompatibelt

## [2.3.0] - 2025-01-22

### Added
- **Full Planned Education API v4 support** - 37 nya verktyg
  - **School Units v4** (15 verktyg):
    - `search_school_units_v4` - Avancerad sökning med fler filtreringsmöjligheter
    - `get_school_unit_details_v4` - Utökad detaljerad information
    - `get_school_unit_education_events` - Alla utbildningstillfällen per skolenhet
    - `get_school_unit_compact_education_events` - Kompakt format (snabbare)
    - `calculate_distance_from_school_unit` - Avståndberäkning från GPS-koordinat
    - `get_school_unit_documents` - Inspektionsrapporter och dokument
    - `get_school_unit_statistics_links` - Länkar till tillgänglig statistik
    - `get_school_unit_statistics_fsk/gr/gran/gy/gyan` - Statistik per skoltyp
    - `get_school_unit_survey_nested` - Skolenkäter i nested format
    - `get_school_unit_survey_flat` - Skolenkäter i flat format
  - **Education Events v4** (4 verktyg):
    - `search_education_events_v4` - Full detaljnivå med omfattande filter
    - `search_compact_education_events_v4` - Kompakt format
    - `count_education_events_v4` - Räkna matchande utbildningstillfällen
    - `count_adult_education_events_v4` - Räkna vuxenutbildningstillfällen
  - **Statistics v4** (9 verktyg):
    - `get_national_statistics_fsk/gr/gran/gy/gyan` - Nationella värden per skoltyp
    - `get_salsa_statistics_gr/gran` - SALSA-bedömningar
    - `get_program_statistics_gy/gyan` - Programspecifik statistik
  - **Support Data v4** (9 verktyg):
    - `get_school_types_v4` - Alla skoltyper
    - `get_geographical_areas_v4` - Län och kommuner
    - `get_principal_organizer_types_v4` - Huvudmanstyper
    - `get_programs_v4` - Gymnasieprogram och inriktningar
    - `get_orientations_v4` - Alla programinriktningar
    - `get_instruction_languages_v4` - Undervisningsspråk
    - `get_distance_study_types_v4` - Distansstudietyper
    - `get_adult_type_of_schooling_v4` - Vuxenutbildningstyper
    - `get_municipality_school_units_v4` - Kommun-skolenhet mappning

### Changed
- **API-klient** utökad för v4-stöd
  - Uppdaterad BaseApiClient med stöd för custom headers
  - PlannedEducationApiClient med alla v4-metoder
  - Korrekt Accept header för v4: `application/vnd.skolverket.plannededucations.api.v4.hal+json`
- **TypeScript typer** för v4
  - 35+ nya interfaces i `planned-education.ts`
  - Fullständig typning för alla v4 responses
  - Support för nested och flat survey strukturer

### Improved
- **Total antal verktyg**: 27 → 64 verktyg
- Mer komplett täckning av Skolverkets Planned Education API
- Bättre statistiktillgång (nationellt, SALSA, per-program)
- Skolenkäter i två format för olika användningsfall
- Avståndberäkning för geografisk filtrering

## [2.2.0] - 2025-01-22

### Added
- **Komplett överensstämmelse med Skolverkets OpenAPI 3.1.0 specifikation**
  - `date` parameter för alla search endpoints (subjects, courses, programs, curriculums)
  - `date` parameter för alla detail endpoints för att hämta versioner som var giltiga vid ett specifikt datum
  - `typeOfProgram` parameter till `get_study_path_codes` för att filtrera efter programtyp (HÖGSKOLEFÖRBEREDANDE, YRKES)
  - `typeOfStudyPath` parameter till `search_programs` för mer exakt filtrering

### Changed
- **Förbättrade tool schemas** med bättre beskrivningar och exempel
- **Uppdaterade TypeScript typer** för att stödja alla nya parametrar
  - `StudyPathSearchParams` inkluderar nu `date`, `typeOfStudyPath` och `typeOfProgram`
  - `ProgramSearchParams` använder nu `typeOfStudyPath` istället för `studyPathType`
  - Alla search params har nu `date` stöd
- **API-klienten** uppdaterad för att skicka date-parametrar till backend

### Improved
- Mer komplett täckning av Skolverkets API-funktionalitet
- Bättre datumbaserad filtrering för historiska läroplansversioner
- Tydligare parameternamn som matchar OpenAPI specifikationen exakt

## [2.1.3] - 2025-10-31

### Added
- **GitHub Actions auto-deploy workflows**
  - `publish-npm.yml` - Automatic npm publishing on tag push
  - `publish-mcp-registry.yml` - Automatic MCP Registry publishing after npm success
  - Triggers on `v*.*.*` tags for seamless releases
- **Deployment documentation**
  - `.github/AUTO_DEPLOY.md` - Complete guide for auto-deploy setup
  - `verify-deployment.sh` - Script for verifying deployments across all platforms

### Changed
- Streamlined release process - single tag push now deploys to npm and MCP Registry
- Improved deployment consistency across npm, MCP Registry, and Render

## [2.1.2] - 2024-10-31

### Fixed
- **npm package now includes server.json** - Fixed missing server.json file in published npm package
- Ensures MCP Registry validation works correctly for npm installations

## [2.1.1] - 2024-10-31

### Added
- **MCP Registry support** - Published to official Model Context Protocol Registry
  - Added `server.json` for MCP Registry configuration
  - Added `mcpName` field to package.json for registry validation
  - Server now discoverable at `io.github.isakskogstad/Skolverket-MCP`

### Changed
- Updated npm package to include `server.json` in published files

## [2.1.0] - 2024-10-31

### Added
- **Community health files**
  - CODE_OF_CONDUCT.md (Contributor Covenant 2.1)
  - SECURITY.md (Security policy and vulnerability reporting)
  - CONTRIBUTING.md (Contribution guidelines)
  - Issue templates (bug report, feature request)
  - Pull request template
- **GitHub features**
  - GitHub Discussions enabled
  - Repository topics for better discoverability
  - Additional badges in README

### Changed
- Improved README with "Two ways to use" section (Remote vs Local)
- Enhanced repository visibility on GitHub

## [2.0.0] - 2025-01-20

### Added
- **Skolenhetsregistret API integration** - Full support för skolenheter
  - `search_school_units` - Sök efter skolenheter med filter
  - `get_school_unit_details` - Hämta detaljer om specifik skolenhet
  - `get_school_units_by_status` - Filtrera efter status (AKTIV, UPPHORT, VILANDE)
  - `search_school_units_by_name` - Sök efter namn

- **Planned Educations API integration** - Full support för vuxenutbildning och statistik
  - **Vuxenutbildning (4 verktyg)**:
    - `search_adult_education` - Sök vuxenutbildningar med omfattande filter
    - `get_adult_education_details` - Detaljerad information om utbildningstillfälle
    - `filter_adult_education_by_distance` - Filtrera distans/campus
    - `filter_adult_education_by_pace` - Filtrera efter studietakt
  - **Stöddata (2 verktyg)**:
    - `get_education_areas` - Hämta utbildningsområden
    - `get_directions` - Hämta inriktningar

- Total of **27 tools** (17 from Syllabus API + 4 from School Units + 6 from Planned Educations)

### Changed
- **Projektnamn**: `skolverket-syllabus-mcp` → `skolverket-mcp`
- **Bin-kommando**: `skolverket-syllabus-mcp` → `skolverket-mcp`
- **Arkitektur**: Refaktorerad till modularitet
  - Ny `src/api/base-client.ts` - Delad HTTP-klient för alla API:er
  - Flyttat Syllabus API klient till `src/api/syllabus-client.ts`
  - Strukturerade verktyg i undermappar: `tools/syllabus/`, `tools/school-units/`, `tools/planned-education/`
- **Typer**: Döpt om `src/types/skolverket.ts` → `src/types/syllabus.ts`
- README med komplett dokumentation för alla 3 API:er

### Improved
- Bättre felhantering över alla API-klienter
- Mer detaljerad TypeScript-typning
- Konsekvent errormeddelande-format
- Utökad API-dokumentation

## [1.0.0] - 2025-01-20

### Added
- Initial release med Skolverkets Läroplan API (Syllabus API)
- **17 verktyg för läroplaner**:
  - 3 ämnesverktyg (subjects)
  - 3 kursverktyg (courses)
  - 3 programverktyg (programs)
  - 3 läroplansverktyg (curriculums)
  - 5 värdesamlingsverktyg (school types, codes, etc.)
- Full TypeScript-implementation
- MCP SDK integration
- Zod schema-validering

[2.0.0]: https://github.com/isakskogstad/Skolverket-MCP/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/isakskogstad/Skolverket-MCP/releases/tag/v1.0.0
