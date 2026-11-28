# UGC-sortering

En lille webapp, der sorterer kundernes egne opslag og anmeldelser (UGC, user generated content), så et marketingteam hurtigt kan se, hvad der kan bruges, hvad kundeservice skal tage sig af, og hvad der er spam.

![Skærmbillede af appen](screenshot.png)

**Prøv den:** https://cc-bit87.github.io/ugc-sortering/ (virker i demo-tilstand uden API-nøgle)

## Hvorfor jeg har lavet den

Kunder deler billeder, videoer og anmeldelser af deres køb hver dag. Det er godt indhold til webshop og annoncer, men nogen skal læse det hele igennem. Jeg ville vise, hvordan AI kan tage første sortering, mens faste regler sørger for, at persondata og spam aldrig glider igennem, selv hvis modellen tager fejl.

## Hvad den kan

- Indlæser produktkatalog og opslag som CSV.
- AI finder ud af, hvilket produkt opslaget handler om, stemningen, om det kan bruges i marketing, og foreslår et kort citat.
- Opslagene lægges i fire kolonner: **Brug i marketing**, **Vurder selv**, **Til kundeservice** og **Kassér**. Man kan flytte dem selv.
- **Faste regler ved siden af AI'en:**
  - Telefonnumre og e-mails skjules, før teksten sendes til en model eller vises.
  - Spam, links og konkurrenter markeres altid.
  - Utilfredse kunder og opslag med persondata går altid til kundeservice.
- Modellens svar valideres. Et produkt-id, der ikke findes i kataloget, bliver kasseret.
- Eksport til CSV.

## Modeller

Vælg under Indstillinger:

| Valg | Hvad det er |
| --- | --- |
| Demo | Ingen AI, kun reglerne. Viser hele flowet uden nøgle. |
| OpenRouter | Cloud-modeller fra fx Anthropic, OpenAI og Google med din egen API-nøgle. Nøglen gemmes kun i din browser. |
| Ollama | En lokal model på din egen maskine, så kundedata ikke forlader huset. Start Ollama med `OLLAMA_ORIGINS=*`. |

## Kør den selv

Der er ingen build-trin og ingen afhængigheder.

```bash
npm start      # starter en lokal server på http://localhost:8080
npm test       # kører testene (Node 20+)
```

## Opbygning

| Fil | Indhold |
| --- | --- |
| `app.js` | Brugerflade og flow |
| `llm.js` | Fælles klient til demo, OpenRouter og Ollama, altid med JSON-svar |
| `prompt.js` | Prompten til modellen |
| `rules.js` | Faste regler: persondata, spam, konkurrenter, stemning og produkt-match |
| `csv.js` | CSV-indlæsning og eksport |
| `tests/` | Tests af regler, sortering og LLM-klient |

Eksempeldata er opdigtede produkter og brugere.

Udviklet med Claude Code.
