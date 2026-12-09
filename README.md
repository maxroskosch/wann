# wann.

Beste Reisezeit, auf einen Blick. Mobile Weltkarte, die rund 1.650 Länder und Regionen für jeden Tag im Jahr nach deinen Präferenzen bewertet.

## Features

* Weltkarte mit Pan und Pinch-Zoom, 3 Stufen: **Beste**, **Gute**, **Schlechte** Reisezeit
* Stufenloser Jahresschieber (z. B. „15. Mai“), Werte werden zwischen den Monatsmitten interpoliert
* Regionen statt nur Länder: Bundesstaaten/Provinzen für große oder klimatisch vielfältige Länder (USA, Brasilien, Indien, Thailand, Australien, …), Großregionen für Spanien, Italien, Frankreich, UK, Philippinen
* Kriterien: Tageshöchsttemperatur, Niederschlag, Regentage, Sonnenstunden, Wassertemperatur. Jedes Kriterium mit Gewichtung (Egal, Wichtig, Sehr wichtig)
* Presets: Strand, Städtetrip, Wandern, Rundreise, Kühl & klar
* Top 10 je Datum: beliebte Reiseziele des gewählten Profils (redaktionell eingestuft in `data/tourism.txt`, 1 bis 3 Sterne), gerankt nach Wetter × Relevanz, max. eins pro Land
* Detailansicht: Bewertung pro Monat, Klimadiagramm, Klimatabelle
* Präferenzen lokal gespeichert, Datum und Region in der URL (teilbar)

## Daten

| Kennzahl | Primärquelle | Ersatz | Zeitraum |
|---|---|---|---|
| Tageshöchsttemperatur | Messstation (Meteostat, ≤ 60 km) | NASA POWER `T2M_MAX` | 2005 bis 2024, Tageswerte |
| Niederschlag, Regentage (≥ 1 mm) | Messstation | NASA POWER `PRECTOTCORR` | 2005 bis 2024 |
| Sonnenstunden/Tag | Messstation (selten verfügbar) | NASA POWER `ALLSKY_KT` (Ångström-Prescott) | 2005 bis 2024 |
| Wassertemperatur | NOAA OISST v2, 1°, mit Landmaske | | 1991 bis 2020 |
| Geometrie | Natural Earth 1:10m Admin-1 | | |

Je Region wird der Referenzort (größte Stadt) abgefragt. Monate, in denen die Station zu lückenhaft ist (weniger als 5 Jahre mit 70 % Abdeckung), werden mit dem Modellwert gefüllt. Meteostat-Daten stehen unter CC BY-NC 4.0 (nur nicht-kommerziell).

### Pipeline

1. `scripts/build_geo.py` baut aus Natural Earth die Regionen (`data/points.json`) und die Karte (`public/data/units.topo.json`, vereinfacht mit mapshaper).
2. `scripts/coast_flags.py` markiert Regionen am Meer (TopoJSON-Bögen, die nur eine Region nutzt, sind Küste).
3. GitHub Action **Klimadaten aktualisieren** (`.github/workflows/climate.yml`) ruft `fetch_stations.py` und `fetch_climate.py` auf und committet `data/stations.json` und `data/climate.json`.
4. `scripts/build_data.mjs` läuft vor jedem Build und erzeugt `public/data/units.json`.

## Touristische Relevanz

`data/tourism.txt` stuft rund 380 Regionen je Profil (Strand, Städtetrip, Wandern, Rundreise, Kühl & klar) mit 1 bis 3 ein. Rang-Score für die Top 10: `Wetter × (0,7 + 0,1 × Sterne)`. Nicht eingestufte Regionen werden auf der Karte bewertet, erscheinen aber nicht in den Top 10. Ergänzen: Zeile `ISO3:Regionsname=Stufe` im passenden Abschnitt; der Build meldet Tippfehler.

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
