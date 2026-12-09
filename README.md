# wann.

Beste Reisezeit, auf einen Blick. Mobile Weltkarte, die rund 1.650 Länder und Regionen für jeden Tag im Jahr nach deinen Präferenzen bewertet.

## Features

* Weltkarte mit Pan und Pinch-Zoom, 3 Stufen: **Beste**, **Gute**, **Schlechte** Reisezeit
* Stufenloser Jahresschieber (z. B. „15. Mai“), Werte werden zwischen den Monatsmitten interpoliert
* Regionen statt nur Länder: Bundesstaaten/Provinzen für große oder klimatisch vielfältige Länder (USA, Brasilien, Indien, Thailand, Australien, …), Großregionen für Spanien, Italien, Frankreich, UK, Philippinen
* Kriterien: Tageshöchsttemperatur, Niederschlag, Regentage, Sonnenstunden, Wassertemperatur. Jedes Kriterium mit Gewichtung (Egal, Wichtig, Sehr wichtig)
* Presets: Strand, Städtetrip, Wandern, Rundreise, Kühl & klar
* Detailansicht: Bewertung pro Monat, Klimadiagramm, Klimatabelle
* Präferenzen lokal gespeichert, Datum und Region in der URL (teilbar)

## Daten

| Kennzahl | Quelle | Zeitraum |
|---|---|---|
| Tageshöchsttemperatur | NASA POWER (MERRA-2) `T2M_MAX` | 2005 bis 2024, Tageswerte |
| Niederschlag, Regentage (≥ 1 mm) | NASA POWER `PRECTOTCORR` | 2005 bis 2024 |
| Sonnenstunden/Tag | aus NASA POWER `ALLSKY_KT` (Ångström-Prescott) | 2005 bis 2024 |
| Wassertemperatur | NOAA OISST v2, Monatsmittel 1° | 1991 bis 2020 |
| Geometrie | Natural Earth 1:10m Admin-1 | |

Je Region wird der Referenzort (größte Stadt) abgefragt.

### Pipeline

1. `scripts/build_geo.py` baut aus Natural Earth die Regionen (`data/points.json`) und die Karte (`public/data/units.topo.json`, vereinfacht mit mapshaper).
2. GitHub Action **Klimadaten aktualisieren** (`.github/workflows/climate.yml`) ruft `scripts/fetch_climate.py` auf und committet `data/climate.json`.
3. `scripts/build_data.mjs` läuft vor jedem Build und erzeugt `public/data/units.json`.

## Bewertung (`src/lib/score.ts`)

* Teil-Scores 0 bis 1 je Kriterium mit weichem Abfall außerhalb des Wunschbereichs
* Gesamt: gewichteter geometrischer Mittelwert (ein klar verfehltes Kriterium zieht stark runter)
* ≥ 0,8 Beste, ≥ 0,5 Gut, sonst Schlecht
* Ohne Meer in Reichweite gilt Wasser als verfehlt (max. „gut“), sofern Wasser nicht auf „Egal“ steht

## Entwicklung

```bash
npm install
npm run dev
```
