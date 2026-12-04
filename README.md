# KrisKollen – klickbara prototyper

Två fristående webbprototyper från hackathonet, byggda utifrån Figma-filen *KrisKollen – MVP* (sidorna Frivilligportalen v2 och Sambandsportalen v2). All data är fiktiv.

| Mapp | Vad | Format |
| --- | --- | --- |
| `Frivilligportalen/` | Appen för frivilliga: registrering (formulär eller AI-samtal), uppdrag, närvaro, tillgänglighet, utbildningar | Mobil (visas i telefonram på dator) |
| `Sambandsportalen/` | Samordnarens portal: lägesbild, karta, uppdrag, matchning, frivilliga, på plats, samverkan, rapporter | Dator |

## Öppna

Dubbelklicka på `index.html` i respektive mapp. Ingen installation, server eller byggsteg behövs. Använd gärna Chrome.

- **Synk mellan apparna:** öppna båda i samma webbläsare. Uppdragsstatus (förfrågan, accepterat, på plats …) delas via `localStorage`-nyckeln `kriskollen.sync.v1` och uppdateras direkt i den andra fliken.
- **Återställ:** demopanelen i Frivilligportalen och *Demo* längst ner i Sambandsportalens meny nollställer allt.
- **Internet:** behövs för typsnittet (Google Fonts) och den riktiga kartan i Sambandsportalen (Leaflet från cdnjs + kartrutor från Esri). Utan internet visas en schematisk karta i stället.

## Struktur

Varje app är tre filer: `index.html`, `styles.css` och `app.js` (vanlig JavaScript utan ramverk, så att den fungerar via `file://`).

- Vyerna är funktioner som returnerar HTML och registreras med en hash-router (`#/hem`, `#/uppdrag/oversvamning` …).
- Klick hanteras via `data-action`-attribut, formulär via `data-form`.
- Tillståndet sparas i `localStorage` (`kriskollen.frivillig.v1` respektive `kriskollen.samband.v1`).
- Designfärger ligger som CSS-variabler i början av `styles.css` (t.ex. `--bar: #455973` för fälten som var svarta i Figma).

## Om kartan

Sambandsportalens karta använder [Leaflet](https://leafletjs.com) med kartrutor från Esri (World Topo Map, reserv: World Street Map). OpenStreetMaps egna servrar blockerar sidor som öppnas som lokal fil, och CARTO kräver API-nyckel. Esris rutor är fria för utveckling och prototyper – för skarp drift behövs avtal, t.ex. ArcGIS-konto eller Lantmäteriets karttjänst.

## Jobba tillsammans

```bash
git clone <repo-url>
cd <repo-mapp>
git pull                      # hämta andras ändringar innan du börjar
# … ändra filer, öppna index.html och testa …
git add -A
git commit -m "Kort beskrivning av ändringen"
git push
```

Jobbar flera i samma fil samtidigt: gör små commits och `git pull` ofta. För större ändringar, skapa en egen branch (`git switch -c min-ändring`) och öppna en pull request.
