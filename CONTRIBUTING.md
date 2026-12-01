# Bidra till Skolverket MCP

Tack för att du vill bidra! Felrapporter, förslag och pull requests är välkomna.

## Kom igång

Du behöver Node.js 20 eller senare.

```bash
git clone https://github.com/isakskogstad/Skolverket-MCP.git
cd Skolverket-MCP
npm install
npm run build
npm test
```

| Kommando | Vad det gör |
| --- | --- |
| `npm run build` | Kompilerar TypeScript till `dist/` |
| `npm run dev` | Startar servern från källkoden och startar om vid ändringar |
| `npm test` | Enhetstester, utan nätverk |
| `npm run smoke` | Anropar alla verktyg mot Skolverkets riktiga API:er |
| `npm run docs:tools` | Genererar om `docs/TOOLS.md` från koden |
| `npm run inspect` | Öppnar servern i MCP Inspector |

## Så är koden uppbyggd

```text
src/
  index.ts            startpunkt (stdio, eller --http)
  http.ts             Streamable HTTP-transport
  server.ts           bygger MCP-servern: verktyg, promptmallar, resurser
  config.ts           inställningar från miljövariabler
  http-client.ts      anrop till Skolverket: timeout, nya försök, cache
  format.ts           gör om API-svar till kompakt text för språkmodeller
  prompts.ts          promptmallar
  resources.ts        resurser (kodlistor)
  tools/
    shared.ts             defineTool och gemensamma parametrar
    syllabus.ts           Syllabus API
    planned-educations.ts Planned Educations API v4
    school-registry.ts    Skolenhetsregistret v2
    health.ts             health_check
tests/                enhetstester (Vitest)
scripts/              röktest och dokumentationsgenerator
```

## Lägga till eller ändra ett verktyg

1. **Utgå från Skolverkets specifikation.** Varje parameter ska finnas i API:ets OpenAPI-specifikation. Gissa aldrig parameternamn; det var huvudorsaken till felen i version 2.
   - Syllabus: <https://api.skolverket.se/syllabus/swagger-ui/index.html>
   - Planned Educations: <https://api.skolverket.se/planned-educations/swagger-ui/index.html>
   - Skolenhetsregistret: <https://api.skolverket.se/skolenhetsregistret/swagger-ui/index.html>
2. **Registrera verktyget med `defineTool`** i rätt fil under `src/tools/`:

   ```ts
   defineTool(
     server,
     'get_example',
     {
       title: 'Kort titel',
       description: 'Vad verktyget gör, när det ska användas och vad det returnerar.',
       input: {
         code: z.string().describe('Vad parametern betyder, med ett exempel.'),
       },
     },
     async (args) => clean(await syllabus(`/example/${args.code}`)),
   );
   ```

   Returnera vanliga objekt. `defineTool` sköter JSON-serialisering, avkortning av stora svar och felhantering.
3. **Skriv beskrivningar för modellen.** Beskriv vad verktyget ger, vilka koder som behövs och var de hämtas. Varje parameter ska ha en beskrivning; det kontrolleras av testerna.
4. **Håll svaren små.** Sidindela listor med `paginate` och kör svaren genom `clean`.
5. **Lägg till ett anrop i `scripts/smoke.mjs`.** Röktestet misslyckas om ett verktyg saknar anrop.
6. **Kör `npm run build && npm test && npm run smoke && npm run docs:tools`** och checka in den uppdaterade `docs/TOOLS.md`.

Lägg hellre till en parameter i ett befintligt verktyg än ett nytt verktyg. Få och tydliga verktyg fungerar bättre för språkmodeller än många snarlika.

## Pull requests

- Skapa en gren från `master` och beskriv vad ändringen löser.
- CI kör bygge och tester på Node 20, 22 och 24 och kontrollerar att `docs/TOOLS.md` är aktuell.
- Uppdatera `CHANGELOG.md` under en ny rubrik om ändringen märks för användare.
- Commit-meddelanden följer gärna [Conventional Commits](https://www.conventionalcommits.org/), till exempel `fix: hantera tomt svar från statistik-API:et`.

## Rapportera fel

Skapa ett [ärende](https://github.com/isakskogstad/Skolverket-MCP/issues) och ange vilken klient du använder (Claude Code, Codex eller annan), serverns version (`npx -y github:isakskogstad/Skolverket-MCP --version`), vilket verktyg som anropades och med vilka argument, samt felmeddelandet. Säkerhetsproblem rapporteras enligt [SECURITY.md](SECURITY.md).

Alla som deltar förväntas följa [uppförandekoden](CODE_OF_CONDUCT.md).
