# Verktygsreferens

> Den här filen genereras från koden med `npm run docs:tools`. Redigera den inte för hand.

Servern har **31 verktyg**, **5 promptmallar** och **4 resurser**. Alla verktyg är skrivskyddade: de läser data från Skolverkets öppna API:er och ändrar ingenting.

## Läroplansdata (Syllabus API)

### `search_subjects`

**Sök ämnen.** Söker ämnen (ämnesplaner/kursplaner) i Skolverkets läroplansdata. Fritextfiltret matchar ämnets namn och kod. Returnerar kod, namn, skolformer, giltighetsdatum och (valfritt) ämnets kurser/nivåer. Gymnasieskolan har både Gy11-ämnen (har canceledDate, t.ex. MAT med kurserna Matematik 1a–5) och Gy25-ämnen (t.ex. MATE med nivåer). Hämta fullständig text med get_subject.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `query` | text |  | Fritext som ska finnas i ämnets namn eller kod, t.ex. "matematik". |
| `schooltype` | text |  | Skolformskod, t.ex. GR (grundskola), GRAN (anpassad grundskola), GY (gymnasieskola), GYAN (anpassad gymnasieskola), VUXGR/VUXGY (komvux), VUXSFI (sfi), SAM, SP, FKLASS, FTH. Alla koder: get_syllabus_reference_data med kind="school_types". |
| `timespan` | `LATEST`, `FUTURE`, `EXPIRED`, `MODIFIED` |  | LATEST = gällande (standard), FUTURE = beslutade men ej ikraftträdda, EXPIRED = upphörda, MODIFIED = ändrade. Standard: `LATEST`. |
| `typeOfSyllabus` | text |  | Typ av styrdokument, t.ex. SUBJECT_SYLLABUS eller COURSE_SYLLABUS. Alla värden: get_syllabus_reference_data med kind="types_of_syllabus". |
| `date` | text |  | Visa det som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |
| `includeCourses` | true/false |  | Ta med ämnets kurser/nivåer (kod, namn, poäng) för varje träff. Standard: `false`. |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

### `get_subject`

**Hämta ämne.** Hämtar ett ämne i sin helhet: syfte, centralt innehåll, betygskriterier/kunskapskrav och (för gymnasiet) ämnets kurser eller nivåer. Exempel på koder: GRGRMAT01 (matematik, grundskolan), MAT (matematik Gy11), MATE (matematik Gy25). Hitta koder med search_subjects.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `code` | text | ja | Ämneskod, t.ex. "GRGRMAT01". |
| `version` | heltal |  | Specifikt versionsnummer. Utelämna för gällande version. Versioner listas med get_syllabus_versions. |
| `date` | text |  | Hämta den version som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |

### `search_courses`

**Sök kurser.** Söker kurser (Gy11, komvux) och nivåer (Gy25) i Skolverkets läroplansdata. Fritextfiltret matchar kursens namn och kod; subjectCode begränsar till ett ämne. Returnerar kurskod, namn, poäng och ämne. Hämta centralt innehåll och betygskriterier med get_course.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `query` | text |  | Fritext som ska finnas i kursens namn eller kod, t.ex. "matematik 1". |
| `subjectCode` | text |  | Ämneskod att begränsa till, t.ex. "MAT" eller "MATE". |
| `schooltype` | text |  | Skolformskod, t.ex. GR (grundskola), GRAN (anpassad grundskola), GY (gymnasieskola), GYAN (anpassad gymnasieskola), VUXGR/VUXGY (komvux), VUXSFI (sfi), SAM, SP, FKLASS, FTH. Alla koder: get_syllabus_reference_data med kind="school_types". |
| `timespan` | `LATEST`, `FUTURE`, `EXPIRED`, `MODIFIED` |  | LATEST = gällande (standard), FUTURE = beslutade men ej ikraftträdda, EXPIRED = upphörda, MODIFIED = ändrade. Standard: `LATEST`. |
| `date` | text |  | Visa det som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

### `get_course`

**Hämta kurs.** Hämtar en kurs eller nivå i sin helhet: centralt innehåll, betygskriterier (E–A), poäng och ämnets syfte. Exempel: MATMAT01c (Matematik 1c, Gy11), MATE1C00X (Matematik nivå 1c, Gy25). Hitta koder med search_courses.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `code` | text | ja | Kurskod, t.ex. "MATMAT01c". |
| `version` | heltal |  | Specifikt versionsnummer. Utelämna för gällande version. Versioner listas med get_syllabus_versions. |
| `date` | text |  | Hämta den version som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |

### `search_programs`

**Sök program.** Söker gymnasieprogram och andra studievägar (nationella program, vidareutbildning, utbildningar med egna examensmål). Returnerar programkod, namn, kategori (yrkes-/högskoleförberedande) och inriktningar. Gy25-program har koder som slutar på 25 (t.ex. NA25, TE25); Gy11-program (NA, TE) har canceledDate men gäller för elever som började före 2025.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `query` | text |  | Fritext som ska finnas i programmets namn eller kod, t.ex. "teknik". |
| `schooltype` | text |  | Skolformskod, t.ex. GR (grundskola), GRAN (anpassad grundskola), GY (gymnasieskola), GYAN (anpassad gymnasieskola), VUXGR/VUXGY (komvux), VUXSFI (sfi), SAM, SP, FKLASS, FTH. Alla koder: get_syllabus_reference_data med kind="school_types". |
| `timespan` | `LATEST`, `FUTURE`, `EXPIRED`, `MODIFIED` |  | LATEST = gällande (standard), FUTURE = beslutade men ej ikraftträdda, EXPIRED = upphörda, MODIFIED = ändrade. Standard: `LATEST`. |
| `typeOfStudyPath` | `ALL`, `PROGRAM`, `PROGRAM25`, `FOURTH_TECHNICAL_YEAR`, `FOURTH_TECHNICAL_YEAR25` |  | Typ av studieväg. PROGRAM = Gy11, PROGRAM25 = Gy25. |
| `date` | text |  | Visa det som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

### `get_program`

**Hämta program.** Hämtar ett program i sin helhet: examensmål, inriktningar, gymnasiegemensamma och programgemensamma ämnen, programfördjupning och yrkesutgångar. Exempel: NA25 (Naturvetenskapsprogrammet Gy25), NA (Gy11). Hitta koder med search_programs.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `code` | text | ja | Programkod, t.ex. "NA25". |
| `version` | heltal |  | Specifikt versionsnummer. Utelämna för gällande version. Versioner listas med get_syllabus_versions. |
| `date` | text |  | Hämta den version som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |

### `list_curriculums`

**Lista läroplaner.** Listar läroplaner med kod, namn och skolformer, t.ex. LGR22 (grundskolan), LGY2025 och GY2011 (gymnasieskolan), FÖ2011 (förskolan), VU2013 (vuxenutbildningen). Hämta läroplanens text med get_curriculum.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schooltype` | text |  | Skolformskod, t.ex. GR (grundskola), GRAN (anpassad grundskola), GY (gymnasieskola), GYAN (anpassad gymnasieskola), VUXGR/VUXGY (komvux), VUXSFI (sfi), SAM, SP, FKLASS, FTH. Alla koder: get_syllabus_reference_data med kind="school_types". |
| `timespan` | `LATEST`, `FUTURE`, `EXPIRED`, `MODIFIED` |  | LATEST = gällande (standard), FUTURE = beslutade men ej ikraftträdda, EXPIRED = upphörda, MODIFIED = ändrade. Standard: `LATEST`. |
| `date` | text |  | Visa det som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |

### `get_curriculum`

**Hämta läroplan.** Hämtar en läroplans text: värdegrund och uppdrag, övergripande mål och riktlinjer med mera. Utan sectionIndex returneras en innehållsförteckning över avsnitten; ange sectionIndex för att läsa ett avsnitt i fulltext.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `code` | text | ja | Läroplanskod, t.ex. "LGR22". Koder listas med list_curriculums. |
| `sectionIndex` | heltal |  | Index för det avsnitt som ska returneras i fulltext (från innehållsförteckningen). |
| `version` | heltal |  | Specifikt versionsnummer. Utelämna för gällande version. Versioner listas med get_syllabus_versions. |
| `date` | text |  | Hämta den version som gällde detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |

### `get_syllabus_versions`

**Versionshistorik.** Listar alla versioner av ett ämne, en kurs, ett program eller en läroplan med versionsnummer, giltighetsdatum och författning (SKOLFS). Hämta sedan en viss version genom att ange version i get_subject, get_course, get_program eller get_curriculum.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `type` | `subject`, `course`, `program`, `curriculum` | ja | Vilken sorts styrdokument koden avser. |
| `code` | text | ja | Kod för ämnet, kursen, programmet eller läroplanen. |

### `get_syllabus_reference_data`

**Kodlistor för läroplansdata.** Hämtar kodlistor ur Syllabus API: skolformer (school_types, expired_school_types), typer av styrdokument (types_of_syllabus), alla ämnes- och kurskoder (subject_and_course_codes, ca 4 500 st) och studievägskoder för program, inriktningar och profiler (study_path_codes, ca 2 900 st). De stora listorna bör filtreras med query.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `kind` | `school_types`, `expired_school_types`, `types_of_syllabus`, `subject_and_course_codes`, `study_path_codes` | ja | Vilken kodlista som ska hämtas. |
| `query` | text |  | Fritext som ska finnas i kod eller namn. |
| `schooltype` | text |  | Endast för study_path_codes: begränsa till skolform, t.ex. "GY". |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

## Skolor, statistik och utbildningar (Planned Educations API)

### `search_school_units`

**Sök skolor.** Söker aktiva skolenheter i Utbildningsguidens data. Filtrera på namn, skolform, kommun/län, huvudmannatyp, årskurser eller avstånd från en koordinat. Returnerar skolenhetskod, namn, adress, skolformer och huvudmannatyp. Skolenhetskoden används sedan i get_school_unit, get_school_unit_statistics, get_school_unit_survey med flera.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `name` | text |  | Skolans namn eller del av namnet, t.ex. "Vasaskolan". |
| `typeOfSchooling` | text |  | Skolformskod med små bokstäver: fsk (förskoleklass), gr (grundskola), gran (anpassad grundskola), gy (gymnasieskola), gyan (anpassad gymnasieskola), sp, sam, vuxgr, vuxgy, vuxgran, vuxgyan, sfi. Alla koder: get_education_reference_data kind="school_types". |
| `geographicalAreaCode` | text |  | Kommunkod (4 siffror, t.ex. "0180" Stockholm) eller länskod (2 siffror, t.ex. "01" Stockholms län). Slå upp koder med get_education_reference_data kind="geographical_areas" och query. |
| `principalOrganizerType` | text |  | Huvudmannatyp, t.ex. "Kommunal" eller "Enskild". Alla värden: get_education_reference_data kind="principal_organizer_types". |
| `schoolOrientation` | text |  | Skolans inriktning, t.ex. "Waldorf", "Konfessionell", "Internationell". |
| `schoolYears` | text |  | Årskurser som skolan ska ha, t.ex. "7,8,9". |
| `resourceSchool` | true/false |  | true = endast resursskolor, false = uteslut resursskolor. |
| `latitude` | tal |  | Latitud i WGS84, decimalform (t.ex. 59.3293). Kräver även longitude och distanceKm. |
| `longitude` | tal |  | Longitud i WGS84, decimalform (t.ex. 18.0686). |
| `distanceKm` | tal |  | Sökradie i kilometer från angiven koordinat. |
| `sort` | text |  | Sortering, t.ex. "name,asc" eller "name,desc". |
| `page` | heltal |  | Sidnummer, 0-indexerat. Standard: `0`. |
| `size` | heltal |  | Antal träffar per sida (1–100, standard 20). Standard: `20`. |

### `get_school_unit`

**Hämta skola.** Hämtar en skolenhet ur Utbildningsguiden: namn, kontaktuppgifter, besöksadress, koordinater, skolformer med årskurser, huvudman och inriktning. Kombinera med get_school_unit_statistics och get_school_unit_survey för resultat och enkätsvar.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text | ja | Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units. |

### `get_school_unit_statistics`

**Statistik för en skola.** Hämtar statistik för en skolenhet och skolform: antal elever, elever per lärare, andel behöriga lärare, resultat på nationella prov, meritvärde och gymnasiebehörighet (gr), examensgrad, betygspoäng och antagningspoäng per program (gy). Varje mått har värden för upp till fem läsår. Utelämna typeOfSchooling för att se vilka skolformer skolan har statistik för. Jämför med get_national_statistics.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text | ja | Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units. |
| `typeOfSchooling` | `fsk`, `gr`, `gran`, `gy`, `gyan` |  | Skolform: fsk, gr, gran, gy eller gyan. Utelämna för att lista tillgängliga skolformer. |

### `get_school_unit_survey`

**Skolenkäten för en skola.** Hämtar resultat från Skolinspektionens skolenkät för en skolenhet: nöjdhet, trygghet, studiero, stöd med mera, per årskurs och termin. Välj enkät: pupilsgr/pupilsgy (elever i grundskola/gymnasieskola) eller custodiansfsk/custodiansgr/custodiansgran (vårdnadshavare). Utelämna survey för att se vilka enkäter som finns för skolan.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text | ja | Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units. |
| `survey` | `custodiansfsk`, `custodiansgr`, `custodiansgran`, `pupilsgr`, `pupilsgy` |  | Vilken enkät som ska hämtas. Utelämna för att lista tillgängliga enkäter. |

### `get_school_unit_documents`

**Dokument för en skola.** Listar dokument kopplade till en skolenhet, främst Skolinspektionens beslut, tillsynsrapporter och skolenkätsrapporter, med titel, typ och länk till PDF.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text | ja | Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units. |
| `typeOfSchooling` | `fsk`, `gr`, `gran`, `gy`, `gyan` |  | Begränsa till en skolform: fsk, gr, gran, gy eller gyan. |

### `get_school_unit_education_events`

**Gymnasieutbildningar på en skola.** Listar de gymnasieutbildningar (program och inriktningar) som en skolenhet erbjuder, med antagningspoäng och programvarianter. Ange studyPathCode för att hämta ett enskilt program på skolan.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text | ja | Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units. |
| `studyPathCode` | text |  | Programkod, t.ex. "NA25". Utelämna för alla program på skolan. |

### `search_education_events`

**Sök gymnasieutbildningar.** Söker gymnasieutbildningar (utbildningstillfällen i gymnasieskolan och anpassade gymnasieskolan) över alla skolor: vilka skolor som erbjuder ett visst program i en kommun eller nära en plats, med antagningspoäng. Sätt countOnly för att bara få antalet träffar. Programkoder: get_education_reference_data kind="programs".

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `studyPathCode` | text |  | Program- eller inriktningskod, t.ex. "NA25" (Naturvetenskapsprogrammet) eller "EK25". |
| `name` | text |  | Skolans namn eller ett helt ord ur namnet. |
| `typeOfSchooling` | `gy`, `gyan` |  | gy = gymnasieskola, gyan = anpassad gymnasieskola. |
| `geographicalAreaCode` | text |  | Kommunkod (4 siffror, t.ex. "0180" Stockholm) eller länskod (2 siffror, t.ex. "01" Stockholms län). Slå upp koder med get_education_reference_data kind="geographical_areas" och query. |
| `principalOrganizerType` | text |  | Huvudmannatyp, t.ex. "Kommunal" eller "Enskild". Alla värden: get_education_reference_data kind="principal_organizer_types". |
| `schoolOrientation` | text |  | Skolans inriktning, t.ex. "Waldorf". |
| `programVariants` | text |  | En eller flera programvarianter, kommaseparerade (t.ex. spetsutbildning, riksrekryterande). Värden: get_education_reference_data kind="program_variants_gy". |
| `resourceSchool` | true/false |  | true = endast resursskolor, false = uteslut resursskolor. |
| `latitude` | tal |  | Latitud i WGS84, decimalform (t.ex. 59.3293). Kräver även longitude och distanceKm. |
| `longitude` | tal |  | Longitud i WGS84, decimalform (t.ex. 18.0686). |
| `distanceKm` | tal |  | Sökradie i kilometer från angiven koordinat. |
| `sort` | text |  | Sortering, t.ex. "name,asc". |
| `countOnly` | true/false |  | Returnera endast antalet träffar. Standard: `false`. |
| `page` | heltal |  | Sidnummer, 0-indexerat. Standard: `0`. |
| `size` | heltal |  | Antal träffar per sida (1–100, standard 20). Standard: `20`. |

### `get_secondary_school_admission`

**Antagningspoäng och elevantal per program.** Hämtar antagningspoäng (lägsta och medel), antal elever och inriktningar för ett eller flera program på angivna gymnasieskolor. Praktiskt för att jämföra samma program på flera skolor i ett anrop.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `programs` | lista | ja | Kombinationer av skolenhet och program att hämta uppgifter för. |

### `calculate_distance_to_school_unit`

**Avstånd till en skola.** Beräknar avståndet (fågelvägen) mellan en skolenhet och en koordinat i WGS84.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text | ja | Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units. |
| `latitude` | tal | ja | Latitud i WGS84, t.ex. 59.3293. |
| `longitude` | tal | ja | Longitud i WGS84, t.ex. 18.0686. |

### `get_national_statistics`

**Rikssnitt.** Hämtar riksgenomsnitt för en skolform, att jämföra en skolas statistik mot: lärartäthet, behöriga lärare, nationella prov, meritvärde med mera. För gymnasieskolan (gy) redovisas rikssnittet per program och programCode krävs (Gy25-koder, t.ex. "NA25").

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `typeOfSchooling` | `fsk`, `gr`, `gran`, `gy`, `gyan` | ja | Skolform: fsk, gr, gran, gy eller gyan. |
| `programCode` | text |  | Programkod. Krävs för gy, t.ex. "NA25" eller "EK25". |

### `get_salsa_statistics`

**SALSA-statistik.** Hämtar SALSA, Skolverkets modell som jämför grundskolors betygsresultat i årskurs 9 med vad som kan förväntas utifrån elevsammansättningen (föräldrars utbildningsnivå, andel nyinvandrade, andel pojkar). Visar faktiskt och modellberäknat meritvärde och avvikelsen mellan dem. Ange schoolUnitCode för en skola, eller filtrera alla skolor på kommun/län och namn.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text |  | Skolenhetskod (8 siffror) för att hämta en enskild skola. |
| `geographicalAreaCode` | text |  | Kommunkod (4 siffror) eller länskod (2 siffror) att filtrera på när alla skolor listas. |
| `name` | text |  | Fritext som ska finnas i skolans namn. |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

### `search_adult_education`

**Sök vuxenutbildning.** Söker utbildningstillfällen inom vuxenutbildningen: komvux (grundläggande och gymnasial nivå), sfi, yrkeshögskola, folkhögskola med flera. Filtrera på sökord, ort, kommun/län, utbildningsform, distans, studietakt och terminsstart. Returnerar titel, anordnare, ort, studietakt, startdatum och id. Hämta detaljer med get_adult_education_event.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `searchTerm` | text |  | Sökord, t.ex. "programmering" eller "undersköterska". |
| `town` | text |  | Studieort(er), kommaseparerade, t.ex. "Solna,Göteborg". |
| `municipality` | text |  | Kommun(er) med namn, t.ex. "Malmö". |
| `county` | text |  | Län med namn, t.ex. "Skåne län". |
| `geographicalAreaCode` | text |  | Kommunkod (4 siffror, t.ex. "0180" Stockholm) eller länskod (2 siffror, t.ex. "01" Stockholms län). Slå upp koder med get_education_reference_data kind="geographical_areas" och query. |
| `typeOfSchool` | text |  | Utbildningsform, t.ex. "yh" (yrkeshögskola), "sfi", "komvuxgycourses". Alla koder: get_education_reference_data kind="adult_school_types". |
| `distance` | true/false |  | true = endast distansutbildningar, false = endast platsbundna. |
| `paceOfStudy` | text |  | Studietakt i procent: ett värde ("100"), flera ("50,100") eller intervall ("25-75"). |
| `semesterStartFrom` | text |  | Terminsstart som intervall ÅÅÅÅ-MM-DDTOÅÅÅÅ-MM-DD, t.ex. "2027-01-01TO2027-06-30". Flera intervall kommasepareras. |
| `directionIds` | text |  | Inriktnings-id, kommaseparerade. Hämtas med get_education_reference_data kind="adult_education_areas". |
| `instructionLanguages` | text |  | Undervisningsspråk, t.ex. "swe" eller "eng". |
| `basicEligibilityOnly` | true/false |  | true = endast utbildningar som bara kräver grundläggande behörighet. |
| `sort` | text |  | Sortering, t.ex. "titleSv:asc" eller "semesterStartFrom:asc". |
| `countOnly` | true/false |  | Returnera endast antalet träffar. Standard: `false`. |
| `page` | heltal |  | Sidnummer, 0-indexerat. Standard: `0`. |
| `size` | heltal |  | Antal träffar per sida (1–100, standard 20). Standard: `20`. |

### `get_adult_education_event`

**Hämta vuxenutbildning.** Hämtar ett utbildningstillfälle inom vuxenutbildningen i detalj: beskrivning, behörighetskrav, omfattning, studietakt, start, avgift, studiemedelsrätt och anordnarens kontaktuppgifter.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `id` | text | ja | Utbildningstillfällets id (educationEventId) från search_adult_education, t.ex. "e.myh.yh.32400". |

### `get_education_reference_data`

**Kodlistor för skolor och utbildningar.** Hämtar kodlistor som används som filter i de andra verktygen: geographical_areas (kommun- och länskoder, sök med query, t.ex. "Malmö"), school_types (skolformskoder), principal_organizer_types (huvudmannatyper), programs (gymnasieprogram och inriktningar), program_variants_gy/program_variants_gyan, adult_school_types (utbildningsformer inom vuxenutbildningen), adult_education_areas (utbildningsområden med inriktnings-id), instruction_languages och distance_study_types.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `kind` | `school_types`, `geographical_areas`, `principal_organizer_types`, `programs`, `program_variants_gy`, `program_variants_gyan`, `adult_school_types`, `adult_education_areas`, `instruction_languages`, `distance_study_types` | ja | Vilken kodlista som ska hämtas. |
| `query` | text |  | Fritext som ska finnas i kod eller namn, t.ex. en kommun. |
| `areaType` | `MUNICIPALITY`, `COUNTY`, `TOWN` |  | Endast för geographical_areas: kommun, län eller ort. |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

## Skolenhetsregistret

### `search_school_registry`

**Sök i Skolenhetsregistret.** Söker skolenheter i Skolenhetsregistret, som även innehåller vilande, upphörda och planerade enheter. Filtrera på kommun, skolform, status, huvudmannens organisationsnummer och/eller namn. Returnerar namn, skolenhetskod och status. För aktiva skolor med adress, statistik och sökning nära en plats är search_school_units ofta bättre. Detaljer: get_school_registry_unit.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `name` | text |  | Fritext som ska finnas i skolenhetens namn. |
| `municipalityCode` | text |  | Kommunkod, 4 siffror (t.ex. "0180" Stockholm, "1280" Malmö). Slå upp med get_education_reference_data kind="geographical_areas". |
| `schoolType` | `FKLASS`, `FTH`, `OPPFTH`, `GR`, `GRAN`, `SP`, `SAM`, `GY`, `GYAN`, `VUX` |  | Skolform: FKLASS förskoleklass, FTH fritidshem, OPPFTH öppen fritidsverksamhet, GR grundskola, GRAN anpassad grundskola, SP specialskola, SAM sameskola, GY gymnasieskola, GYAN anpassad gymnasieskola, VUX komvux. |
| `status` | `AKTIV`, `VILANDE`, `UPPHORT`, `PLANERAD` |  | Skolenhetens status. Utelämna för alla statusar. |
| `organizationNumber` | text |  | Begränsa till skolenheter hos huvudmannen med detta organisationsnummer (10 siffror). |
| `schoolUnitType` | `SKOLENHET`, `CENTRAL`, `UTLAND` |  | Typ av skolenhet. |
| `modifiedAfter` | text |  | Endast poster som ändrats från och med detta datum (ÅÅÅÅ-MM-DD). |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

### `get_school_registry_unit`

**Hämta skolenhet ur Skolenhetsregistret.** Hämtar registeruppgifter för en skolenhet: namn, status, start-/slutdatum, adresser med koordinater, rektor, kontaktuppgifter, skolformer med årskurser, inriktning och huvudman. Fungerar även för upphörda enheter och för historiska datum.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `schoolUnitCode` | text | ja | Skolenhetskod, 8 siffror (t.ex. "44673074"). Hittas med search_school_units. |
| `searchDate` | text |  | Visa uppgifterna som de var detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |

### `search_organizers`

**Sök huvudmän.** Söker huvudmän (kommuner, regioner, staten och enskilda huvudmän som friskolekoncerner) i Skolenhetsregistret. Returnerar namn, organisationsnummer och huvudmannatyp. Detaljer och huvudmannens skolenheter: get_organizer.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `name` | text |  | Fritext som ska finnas i huvudmannens namn, t.ex. "Academedia". |
| `organizerType` | `KOMMUN`, `REGION`, `STAT`, `SAME`, `ENSKILD`, `SPECIAL`, `KOMMFORB`, `HMANUTL` |  | Huvudmannatyp: KOMMUN, REGION, STAT, SAME (Sameskolstyrelsen), ENSKILD, SPECIAL (Specialpedagogiska skolmyndigheten), KOMMFORB (kommunalförbund), HMANUTL (utlandsskola). |
| `modifiedAfter` | text |  | Endast poster som ändrats från och med detta datum (ÅÅÅÅ-MM-DD). |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

### `get_organizer`

**Hämta huvudman.** Hämtar en huvudman ur Skolenhetsregistret: namn, typ, bolagsform, kontaktuppgifter, skolformer samt koderna för huvudmannens skolenheter och avtal. Hitta organisationsnummer med search_organizers eller i svaret från get_school_registry_unit.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `organizationNumber` | text | ja | Organisationsnummer, 10 siffror utan bindestreck (t.ex. "2120000142" för Stockholms kommun). |
| `searchDate` | text |  | Visa uppgifterna som de var detta datum (ÅÅÅÅ-MM-DD). Standard är dagens datum. |

### `search_education_providers`

**Sök utbildningsanordnare.** Söker utbildningsanordnare inom vuxenutbildningen (externa anordnare som bedriver komvux på entreprenad) i Skolenhetsregistret. Kan filtreras på om anordnaren har betygsrätt. Ange educationProviderCode för att hämta en enskild anordnare med detaljer.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `name` | text |  | Fritext som ska finnas i anordnarens namn. |
| `gradingRights` | true/false |  | true = endast anordnare med betygsrätt, false = endast utan. |
| `educationProviderCode` | text |  | Hämta en enskild anordnare med fullständiga uppgifter (8 siffror). Övriga filter ignoreras. |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

### `search_contracts`

**Sök entreprenadavtal.** Söker avtal om entreprenad mellan huvudmän och utbildningsanordnare inom vuxenutbildningen i Skolenhetsregistret. Visar vilka anordnare en kommun anlitar, eller vilka kommuner en anordnare har avtal med.

| Parameter | Typ | Krävs | Beskrivning |
| --- | --- | --- | --- |
| `name` | text |  | Fritext som ska finnas i huvudmannens eller anordnarens namn. |
| `organizerOrganizationNumber` | text |  | Huvudmannens organisationsnummer (10 siffror). |
| `educationProviderOrganizationNumber` | text |  | Utbildningsanordnarens organisationsnummer (10 siffror). |
| `limit` | heltal |  | Max antal poster i svaret (1–200, standard 50). Standard: `50`. |
| `offset` | heltal |  | Antal poster att hoppa över. Använd nextOffset från föregående svar för att bläddra. Standard: `0`. |

## Diagnostik

### `health_check`

**Kontrollera anslutningen.** Kontrollerar att Skolverkets tre API:er (Syllabus, Skolenhetsregistret, Planned Educations) svarar och visar deras version och svarstid. Använd vid felsökning när andra verktyg ger oväntade fel.

Inga parametrar.

## Promptmallar

| Namn | Beskrivning | Argument |
| --- | --- | --- |
| `analysera_kurs` | Går igenom en kurs eller nivå: centralt innehåll, betygskriterier och progression. | `kurs` |
| `jamfor_skolor` | Jämför två eller flera skolor utifrån statistik, skolenkät och rikssnitt. | `skolor`, `kommun` (valfri) |
| `hitta_gymnasieutbildning` | Hittar skolor som erbjuder ett gymnasieprogram i en kommun, med antagningspoäng. | `program`, `kommun` |
| `hitta_vuxenutbildning` | Söker komvux-, sfi- och yrkeshögskoleutbildningar utifrån ämne och ort. | `amne`, `ort` (valfri), `distans` (valfri) |
| `planera_undervisning` | Tar fram ett planeringsunderlag för en kurs eller ett ämne utifrån styrdokumenten. | `kurs`, `veckor` (valfri) |

## Resurser

| URI | Innehåll |
| --- | --- |
| `skolverket://kodlistor/skolformer` | Skolformskoder som används i Syllabus API, t.ex. GR, GY, GYAN, VUXGY. |
| `skolverket://kodlistor/laroplaner` | Koder och namn för gällande läroplaner, t.ex. LGR22 och LGY2025. |
| `skolverket://kodlistor/kommuner-och-lan` | Områdeskoder (geographicalAreaCode) för alla kommuner och län. |
| `skolverket://kodlistor/gymnasieprogram` | Programkoder och inriktningar för gymnasieskolan och anpassade gymnasieskolan. |
