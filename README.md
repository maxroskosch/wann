# wann.

Beste Reisezeit, auf einen Blick. Interaktive, mobil optimierte Weltkarte, die jedes Ziel pro Monat nach deinen Präferenzen bewertet.

## Features (MVP)

* Weltkarte mit Pan und Pinch Zoom, 3 Stufen Färbung: **Beste**, **Gute**, **Schlechte** Reisezeit
* Monatsauswahl (Jan bis Dez), Ranking der Top-Ziele, Suche
* Präferenzen: Wunschtemperatur (von/bis), max. Niederschlag, Gewichtung Temperatur vs. Trockenheit, Presets (Strand, Städtetrip, Wandern, Rundreise, Kühl & klar)
* Detailansicht je Ziel: Monatsleiste, beste/gute Monate, Klimadiagramm
* 181 Länder plus 27 Regionen mit abweichendem Klima (z. B. Kanaren, Goa, Phuket vs. Koh Samui, Patagonien)
* Präferenzen werden lokal gespeichert, Monat und Ziel stehen in der URL (teilbar)

## Bewertungslogik

`src/lib/score.ts`

* Temperatur: 1,0 im Wunschbereich, linear auf 0 bei 7 °C Abweichung
* Regen: 1,0 bis zur Grenze, danach weich auf 0 (ca. 2,5 × Grenze)
* Gesamt: gewichteter geometrischer Mittelwert (ein komplett verfehltes Kriterium zieht den Monat runter)
* Stufen: ≥ 0,8 Beste, ≥ 0,5 Gut, sonst Schlecht

## Daten

`src/data/climate.ts` enthält langjährige Mittel (Tageshöchsttemperatur, Monatsniederschlag) eines Referenzorts je Ziel. Die Werte sind im MVP Näherungen. Mit `npm run fetch-climate` lassen sich echte ERA5 Mittel (1995 bis 2024) über Open-Meteo erzeugen.

## Entwicklung

```bash
npm install
npm run dev      # lokal
npm run build    # Produktion
```

Stack: Vite, React, TypeScript, d3-geo/d3-zoom, world-atlas (Natural Earth 1:110m). Deployment: Vercel.
