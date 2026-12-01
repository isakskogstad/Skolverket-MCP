<img width="700" height="220" alt="Skolverket MCP logo" src="https://github.com/user-attachments/assets/74563bdb-eea4-4276-a58c-ec89b11806ed" />

# Skolverket MCP

[![CI](https://github.com/isakskogstad/Skolverket-MCP/actions/workflows/ci.yml/badge.svg)](https://github.com/isakskogstad/Skolverket-MCP/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-orange)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2020-brightgreen)](https://nodejs.org/)

Ge din AI-assistent direkt tillgång till Skolverkets öppna data. Skolverket MCP är en [MCP-server](https://modelcontextprotocol.io/) som låter Claude Code, Codex, Claude, ChatGPT och andra AI-verktyg slå upp läroplaner, kurser, skolor, statistik och utbildningar direkt hos Skolverket, i stället för att gissa.

Du kan till exempel fråga:

- _"Vad krävs för betyget A i Matematik 1c?"_
- _"Vilka gymnasieskolor i Malmö har Naturvetenskapsprogrammet, och vad är antagningspoängen?"_
- _"Jämför meritvärde och andel behöriga lärare för Vasaskolan och rikssnittet."_
- _"Hitta yrkeshögskoleutbildningar i programmering på distans."_

Ingen API-nyckel och inget konto behövs. Servern läser bara data, den ändrar ingenting.

---

## Innehåll

- [Snabbast: anslut direkt, utan installation](#snabbast-anslut-direkt-utan-installation)
  - [Claude Code](#claude-code)
  - [Codex](#codex)
  - [Claude (webb, dator och mobil)](#claude-webb-dator-och-mobil)
  - [ChatGPT](#chatgpt)
- [Kör servern på din egen dator](#kör-servern-på-din-egen-dator)
- [Prova att det fungerar](#prova-att-det-fungerar)
- [Vad kan servern göra?](#vad-kan-servern-göra)
- [Exempel på frågor](#exempel-på-frågor)
- [Alternativ installation från källkod](#alternativ-installation-från-källkod)
- [Egen fjärrserver och HTTP-läge](#egen-fjärrserver-och-http-läge)
- [Inställningar](#inställningar)
- [Felsökning](#felsökning)
- [Utveckling](#utveckling)

---

## Snabbast: anslut direkt, utan installation

Det finns en publik server som du ansluter till med en webbadress. Du behöver inte installera något och inget konto krävs:

```text
https://skolverket-mcp-free.onrender.com/mcp
```

Välj ditt verktyg nedan.

### Claude Code

Kör i terminalen:

```bash
claude mcp add --transport http --scope user skolverket https://skolverket-mcp-free.onrender.com/mcp
```

Kontrollera med `claude mcp list`. Starta sedan `claude` och ställ en fråga, till exempel _"Vilka betygskriterier gäller för Matematik 1c?"_

### Codex

Kör i terminalen:

```bash
codex mcp add skolverket --url https://skolverket-mcp-free.onrender.com/mcp
```

Kontrollera med `codex mcp list`, eller skriv `/mcp` inne i Codex. Inställningen delas mellan Codex CLI, IDE-tillägget och skrivbordsappen.

### Claude (webb, dator och mobil)

1. Öppna **Customize → Connectors** (på webben eller i datorappen).
2. Välj **+ Add** och sedan **Add custom connector**.
3. Ange ett namn, till exempel _Skolverket_, och adressen ovan.
4. Välj **No sign in** under autentisering och klicka på **Add**.
5. Aktivera anslutningen i en chatt via **+** och **Connectors**.

Egna anslutningar finns på alla planer. Gratisplanen tillåter en. I Team och Enterprise lägger en ägare till anslutningen under organisationens inställningar.

### ChatGPT

1. Öppna [chatgpt.com/plugins](https://chatgpt.com/plugins) i webbläsaren.
2. Klicka på plusknappen och välj **Add custom MCP server**.
3. Ange ett namn och adressen ovan som **Server URL**.
4. Välj **No authentication**, godkänn varningen och skapa.
5. Använd servern i en chatt genom att skriva `@` och välja den.

Vilka planer som får lägga till egna MCP-servrar varierar och ändras över tid. I skrivande stund gäller det främst Business, Enterprise och Edu, och i begränsad form Pro. Se [OpenAI:s hjälpsida](https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta) för aktuella villkor.

Menyerna i båda apparna byter namn ibland. Leta efter _connectors_, _apps_ eller _MCP_ i inställningarna om stegen inte stämmer exakt.

> **Bra att veta om den publika servern:** Den körs på en kostnadsfri nivå och somnar efter 15 minuter utan trafik. Första frågan efter en paus kan därför ta upp till en minut, eller misslyckas en gång. Försök då igen. Använder du Skolverket MCP ofta är det bättre att [köra servern på din egen dator](#kör-servern-på-din-egen-dator) eller [starta en egen fjärrserver](#starta-en-egen-fjärrserver).

---

## Kör servern på din egen dator

Med en lokal server slipper du väntetiden när den publika servern har somnat, och du är inte beroende av att den är uppe. Det fungerar i Claude Code, Codex, Claude Desktop, Cursor och andra verktyg som kan starta program på din dator. Chattapparna ChatGPT och Claude på webben kan inte det; använd [webbadressen ovan](#snabbast-anslut-direkt-utan-installation) för dem.

### Steg 1: Kontrollera att du har Node.js

Servern behöver [Node.js](https://nodejs.org/) version 20 eller senare. Kontrollera i terminalen:

```bash
node --version
```

Får du `v20` eller högre är du klar. Annars installerar du senaste LTS-versionen från [nodejs.org](https://nodejs.org/).

### Steg 2: Lägg till servern i ditt AI-verktyg

Välj det verktyg du använder. Du behöver inte ladda ner något själv: kommandot `npx` hämtar och startar servern åt dig.

> **Bra att veta:** Första starten tar en halv minut eftersom servern laddas ner och byggs. Därefter går det på någon sekund.

### Claude Code (lokalt)

**1. Lägg till servern.** Kör i terminalen (inte inne i en Claude Code-session):

```bash
claude mcp add --scope user skolverket -- npx -y github:isakskogstad/Skolverket-MCP
```

Så här läser du kommandot:

| Del            | Betydelse                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--scope user` | Servern blir tillgänglig i alla dina projekt. Utelämna flaggan om den bara ska gälla mappen du står i (`local`, standard), eller använd `--scope project` för att dela den med teamet via filen `.mcp.json`. |
| `skolverket`   | Namnet du ger servern.                                                                                                                                                                                       |
| `--`           | Allt efter detta är kommandot som startar servern.                                                                                                                                                           |

**2. Kontrollera att den är ansluten:**

```bash
claude mcp list
```

Du ska se `skolverket` med status _Connected_.

**3. Använd den.** Starta `claude` och ställ en fråga, till exempel:

```text
Vilka betygskriterier gäller för Matematik 1c?
```

Inne i en session visar `/mcp` alla anslutna servrar och deras verktyg. Promptmallarna når du som snedstreckskommandon, till exempel `/mcp__skolverket__analysera_kurs Matematik 1c`.

<details>
<summary>Dela servern med teamet via <code>.mcp.json</code></summary>

Lägg filen `.mcp.json` i projektets rot och checka in den. Alla som öppnar projektet i Claude Code får då frågan om de vill aktivera servern.

```json
{
  "mcpServers": {
    "skolverket": {
      "command": "npx",
      "args": ["-y", "github:isakskogstad/Skolverket-MCP"]
    }
  }
}
```

</details>

<details>
<summary>Ta bort eller byta ut servern</summary>

```bash
claude mcp get skolverket      # visa konfigurationen
claude mcp remove skolverket   # ta bort den
```

Har du en äldre version (2.x) installerad tar du bort den först och lägger sedan till den på nytt enligt ovan.

</details>

### Codex (lokalt)

Codex CLI, Codex i IDE:n och skrivbordsappen delar samma inställningsfil, `~/.codex/config.toml`. Lägger du till servern på ett ställe fungerar den alltså överallt.

**1. Lägg till servern.** Öppna `~/.codex/config.toml` (i IDE-tillägget: kugghjulet → _Codex Settings_ → _Open config.toml_) och lägg till:

```toml
[mcp_servers.skolverket]
command = "npx"
args = ["-y", "github:isakskogstad/Skolverket-MCP"]
startup_timeout_sec = 60
```

`startup_timeout_sec = 60` ger servern tid att laddas ner första gången. Codex väntar annars bara 10 sekunder.

Föredrar du terminalen gör det här kommandot samma sak, men utan den förlängda starttiden:

```bash
codex mcp add skolverket -- npx -y github:isakskogstad/Skolverket-MCP
```

**2. Kontrollera att den är ansluten:**

```bash
codex mcp list
```

**3. Använd den.** Starta `codex` och skriv `/mcp` för att se att `skolverket` är aktiv. Ställ sedan en fråga:

```text
Vilka gymnasieskolor i Malmö erbjuder Naturvetenskapsprogrammet?
```

<details>
<summary>Bara i ett visst projekt</summary>

Lägg samma `[mcp_servers.skolverket]`-block i `.codex/config.toml` i projektmappen. Codex läser filen i projekt som du har markerat som betrodda.

</details>

### Claude Desktop

1. Öppna **Settings → Developer → Edit Config**. Då öppnas filen `claude_desktop_config.json`.
2. Lägg till servern:

```json
{
  "mcpServers": {
    "skolverket": {
      "command": "npx",
      "args": ["-y", "github:isakskogstad/Skolverket-MCP"]
    }
  }
}
```

3. Spara, avsluta Claude Desktop helt och starta det igen.

Filen ligger i `~/Library/Application Support/Claude/` på macOS och i `%APPDATA%\Claude\` på Windows.

### Cursor, VS Code och andra klienter

Alla klienter som stöder MCP över stdio fungerar. Använd klientens inställning för MCP-servrar och ange:

- **Kommando:** `npx`
- **Argument:** `-y`, `github:isakskogstad/Skolverket-MCP`

I klienter som använder JSON ser det oftast ut så här:

```json
{
  "mcpServers": {
    "skolverket": {
      "command": "npx",
      "args": ["-y", "github:isakskogstad/Skolverket-MCP"]
    }
  }
}
```

---

---

## Prova att det fungerar

Be assistenten köra en hälsokontroll:

```text
Kör health_check i skolverket-servern.
```

Svaret ska visa `"status": "ok"` och tre API:er som svarar. Prova sedan en riktig fråga:

```text
Hur många elever har Abrahamsbergsskolan i Stockholm och hur stor andel av lärarna är behöriga?
```

---

## Vad kan servern göra?

Servern har **31 verktyg**, 5 promptmallar och 4 resurser, fördelade på Skolverkets tre öppna API:er. Fullständig beskrivning av varje verktyg och parameter finns i [docs/TOOLS.md](docs/TOOLS.md).

### Läroplaner, ämnen, kurser och program

Källa: [Syllabus API](https://api.skolverket.se/syllabus/swagger-ui/index.html)

| Verktyg                              | Används för                                                       |
| ------------------------------------ | ----------------------------------------------------------------- |
| `search_subjects`, `get_subject`     | Hitta ämnen och läsa syfte, centralt innehåll och betygskriterier |
| `search_courses`, `get_course`       | Hitta kurser (Gy11) och nivåer (Gy25) och läsa dem i fulltext     |
| `search_programs`, `get_program`     | Gymnasieprogram med examensmål, inriktningar och ämnen            |
| `list_curriculums`, `get_curriculum` | Läroplaner som LGR22 och LGY2025, avsnitt för avsnitt             |
| `get_syllabus_versions`              | Versionshistorik: hur ett styrdokument har ändrats över tid       |
| `get_syllabus_reference_data`        | Kodlistor: skolformer, ämnes- och kurskoder, studievägskoder      |

### Skolor, statistik och utbildningar

Källa: [Planned Educations API](https://api.skolverket.se/planned-educations/swagger-ui/index.html), samma data som i Utbildningsguiden

| Verktyg                                                       | Används för                                                                       |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `search_school_units`, `get_school_unit`                      | Hitta skolor efter namn, kommun, skolform eller avstånd från en plats             |
| `get_school_unit_statistics`                                  | Elevantal, lärartäthet, behöriga lärare, nationella prov, meritvärde, examensgrad |
| `get_school_unit_survey`                                      | Skolinspektionens skolenkät: trygghet, studiero, nöjdhet                          |
| `get_school_unit_documents`                                   | Skolinspektionens beslut och rapporter                                            |
| `get_school_unit_education_events`, `search_education_events` | Vilka gymnasieprogram som ges var, med antagningspoäng                            |
| `get_secondary_school_admission`                              | Jämför antagningspoäng och elevantal för program på flera skolor                  |
| `get_national_statistics`                                     | Rikssnitt att jämföra en skola mot                                                |
| `get_salsa_statistics`                                        | SALSA: betygsresultat i relation till elevsammansättning                          |
| `search_adult_education`, `get_adult_education_event`         | Komvux, sfi och yrkeshögskola                                                     |
| `calculate_distance_to_school_unit`                           | Avstånd mellan en skola och en plats                                              |
| `get_education_reference_data`                                | Kodlistor: kommun- och länskoder, skolformer, program                             |

### Skolenhetsregistret

Källa: [Skolenhetsregistret](https://api.skolverket.se/skolenhetsregistret/swagger-ui/index.html), det officiella registret

| Verktyg                                              | Används för                                                          |
| ---------------------------------------------------- | -------------------------------------------------------------------- |
| `search_school_registry`, `get_school_registry_unit` | Alla skolenheter, även upphörda och vilande, med rektor och adresser |
| `search_organizers`, `get_organizer`                 | Huvudmän: kommuner och friskolekoncerner, och vilka skolor de driver |
| `search_education_providers`, `search_contracts`     | Utbildningsanordnare och entreprenadavtal inom vuxenutbildningen     |

Dessutom finns `health_check`, som kontrollerar att Skolverkets API:er svarar.

### Promptmallar

Färdiga arbetsflöden som klienten visar som kommandon: `analysera_kurs`, `jamfor_skolor`, `hitta_gymnasieutbildning`, `hitta_vuxenutbildning` och `planera_undervisning`.

---

## Exempel på frågor

**För lärare**

- "Jämför betygskriterierna för E och A i Svenska 1 och föreslå bedömningsuppgifter."
- "Vad säger LGR22 om skolans värdegrund?"
- "Hur skiljer sig Matematik 1c i Gy11 från nivå 1c i Gy25?"

**För elever och föräldrar**

- "Vilka inriktningar har Teknikprogrammet och vilka ämnen ingår?"
- "Vilka grundskolor finns inom två kilometer från Odenplan?"
- "Vad svarar eleverna på Vasaskolan om trygghet och studiero?"

**För utredare och journalister**

- "Vilka skolor driver Academedia, och hur många är gymnasieskolor?"
- "Vilka grundskolor i Göteborg presterar bäst jämfört med SALSA-modellens förväntade värde?"
- "Hur har ämnesplanen i programmering ändrats mellan versionerna?"

**Bra att veta om gymnasiet:** Skolverkets data innehåller två parallella system. Gy11 gäller elever som började före hösten 2025 (program som `NA`, kurser som `MATMAT01c`). Gy25 gäller därefter (program som `NA25`, ämnen med nivåer som `MATE1C00X`). Säg vilket du menar om det spelar roll.

---

## Alternativ installation från källkod

Vill du ha full kontroll, arbeta utan nätverk vid start eller utveckla själv kan du bygga servern lokalt:

```bash
git clone https://github.com/isakskogstad/Skolverket-MCP.git
cd Skolverket-MCP
npm install
npm run build
```

Peka sedan ditt verktyg på den byggda filen. Använd den fullständiga sökvägen:

```bash
# Claude Code
claude mcp add --scope user skolverket -- node /fullständig/sökväg/till/Skolverket-MCP/dist/index.js

# Codex
codex mcp add skolverket -- node /fullständig/sökväg/till/Skolverket-MCP/dist/index.js
```

Uppdatera senare med `git pull && npm install && npm run build`.

---

---

## Egen fjärrserver och HTTP-läge

### Starta en egen fjärrserver

Vill du inte dela den publika servern med andra kan du starta en egen, kostnadsfritt, på [Render](https://render.com/):

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/isakskogstad/Skolverket-MCP)

1. Klicka på knappen och logga in på Render (gratiskonto räcker).
2. Render läser filen [`render.yaml`](render.yaml) i repot och föreslår en tjänst på den kostnadsfria nivån. Godkänn.
3. Vänta några minuter medan tjänsten byggs. Du får sedan en egen adress som slutar på `.onrender.com`.
4. Din MCP-adress är den adressen med `/mcp` på slutet. Kontrollera att den fungerar genom att öppna adressen med `/health` på slutet; du ska se `"status":"ok"`.

### Köra HTTP-servern själv

Du kan också starta HTTP-läget på en egen dator eller server:

```bash
npx -y github:isakskogstad/Skolverket-MCP --http
# eller från källkod:
npm run start:http
```

Servern lyssnar då på `http://127.0.0.1:3000/mcp`. För drift i container finns en `Dockerfile`:

```bash
docker build -t skolverket-mcp .
docker run -p 3000:3000 skolverket-mcp
```

Servern har ingen inloggning, eftersom den bara lämnar ut offentlig data. Publicerar du den på internet bör du sätta `RATE_LIMIT_PER_MINUTE` (blueprinten för Render gör det åt dig).

---

---

## Inställningar

Allt fungerar utan inställningar. Vid behov kan du styra servern med miljövariabler:

| Variabel                        | Standard            | Beskrivning                                                                |
| ------------------------------- | ------------------- | -------------------------------------------------------------------------- |
| `SKOLVERKET_API_TIMEOUT_MS`     | `30000`             | Maxtid per anrop till Skolverket                                           |
| `SKOLVERKET_MAX_RETRIES`        | `2`                 | Antal nya försök vid tillfälliga fel                                       |
| `SKOLVERKET_ENABLE_CACHE`       | `true`              | Mellanlagra svar i minnet                                                  |
| `SKOLVERKET_CACHE_TTL_MS`       | `600000`            | Hur länge svar mellanlagras (10 minuter)                                   |
| `SKOLVERKET_MAX_RESPONSE_CHARS` | `60000`             | Maxlängd på ett verktygssvar innan det kortas av                           |
| `LOG_LEVEL`                     | `info`              | `debug`, `info`, `warn`, `error` eller `silent`. Loggar skrivs till stderr |
| `PORT`, `HOST`                  | `3000`, `127.0.0.1` | Endast HTTP-läge. Använd `HOST=0.0.0.0` i container                        |
| `ALLOWED_HOSTS`                 | –                   | Endast HTTP-läge: tillåtna värdnamn, kommaseparerade                       |
| `CORS_ORIGIN`                   | –                   | Endast HTTP-läge: tillåtna webbursprung, eller `*`                         |
| `RATE_LIMIT_PER_MINUTE` | `0` | Endast HTTP-läge: max antal anrop per IP-adress och minut. `0` betyder ingen gräns |
| `TRUST_PROXY` | `0` | Endast HTTP-läge: antal omvända proxyservrar framför servern, så att rätt IP-adress används |

Så här anger du en miljövariabel:

```bash
# Claude Code
claude mcp add --scope user --env LOG_LEVEL=debug skolverket -- npx -y github:isakskogstad/Skolverket-MCP
```

```toml
# Codex: ~/.codex/config.toml
[mcp_servers.skolverket.env]
LOG_LEVEL = "debug"
```

---

## Felsökning

**Servern syns inte eller startar inte**

- Kontrollera att `node --version` visar 20 eller högre.
- Kör kommandot direkt i terminalen för att se felmeddelandet: `npx -y github:isakskogstad/Skolverket-MCP --version`. Det ska skriva ut ett versionsnummer.
- `npx` behöver `git` för att hämta från GitHub. Saknas det, installera [git](https://git-scm.com/) eller använd [installation från källkod](#alternativ-installation-från-källkod).

**Servern hinner inte starta första gången (timeout)**

- Codex: sätt `startup_timeout_sec = 60` enligt ovan.
- Claude Code: starta med längre väntetid en gång, `MCP_TIMEOUT=60000 claude`. Nästa gång är servern redan nedladdad.
- Eller kör `npx -y github:isakskogstad/Skolverket-MCP --version` en gång i förväg.

**Verktygen finns men svaren är fel eller tomma**

- Be assistenten köra `health_check`. Visar den `degraded` eller `down` ligger felet hos Skolverkets API.
- Statistik som visas som `.` eller `..` saknas eller är sekretessprickad hos Skolverket.

**Svaret är avkortat**

- Stora svar kortas av för att inte fylla assistentens minne. Be om en snävare sökning, eller höj `SKOLVERKET_MAX_RESPONSE_CHARS`.

**Jag uppgraderar från version 2.x**

- Verktygen har bytt namn och blivit färre. Se [CHANGELOG.md](CHANGELOG.md) för en översättningstabell.

Hittar du ett fel? [Skapa ett ärende](https://github.com/isakskogstad/Skolverket-MCP/issues).

---

## Utveckling

```bash
npm install
npm run build        # kompilera TypeScript till dist/
npm test             # enhetstester (utan nätverk)
npm run smoke        # anropar alla verktyg mot Skolverkets riktiga API:er
npm run docs:tools   # generera om docs/TOOLS.md
npm run inspect      # öppna servern i MCP Inspector
```

Koden är uppdelad så här:

```text
src/
  index.ts            startpunkt (stdio, eller --http)
  http.ts             Streamable HTTP-transport
  server.ts           bygger MCP-servern: verktyg, promptmallar, resurser
  http-client.ts      anrop till Skolverket: timeout, nya försök, cache
  format.ts           gör om API-svar till kompakt text för språkmodeller
  tools/              ett verktygsbibliotek per API
```

Se [CONTRIBUTING.md](CONTRIBUTING.md) om du vill bidra.

---

## Om projektet

Skapad av [Isak Skogstad](https://x.com/isakskogstad). Licens: [MIT](LICENSE).

All data kommer från [Skolverkets öppna API:er](https://www.skolverket.se/om-skolverket/oppna-data) och får användas fritt. Projektet är fristående och drivs inte av Skolverket.
