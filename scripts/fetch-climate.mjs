// Erzeugt echte Klimamittel (Tageshöchsttemperatur, Niederschlag) pro Ziel aus Open-Meteo (ERA5 Reanalyse).
// Nutzung: node scripts/fetch-climate.mjs   → schreibt src/data/climate.generated.json
// Hinweis: Open-Meteo ist für nicht-kommerzielle Nutzung frei; bei kommerziellem Einsatz API-Key nötig.
import { readFileSync, writeFileSync } from "node:fs";

const START = "1995-01-01";
const END = "2024-12-31";
const src = readFileSync(new URL("../src/data/climate.ts", import.meta.url), "utf8");
const rows = [...src.matchAll(/\["([A-Z-]+)", "[^"]+", "[^"]+", (-?[\d.]+), (-?[\d.]+),/g)].map((m) => ({
  id: m[1], lat: +m[2], lon: +m[3],
}));

const out = {};
for (const r of rows) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${r.lat}&longitude=${r.lon}` +
    `&start_date=${START}&end_date=${END}&daily=temperature_2m_max,precipitation_sum&timezone=UTC`;
  const res = await fetch(url);
  if (!res.ok) { console.error(r.id, res.status); continue; }
  const j = await res.json();
  const t = Array.from({ length: 12 }, () => []);
  const p = Array.from({ length: 12 }, () => 0);
  const years = new Set();
  j.daily.time.forEach((d, i) => {
    const m = +d.slice(5, 7) - 1;
    years.add(d.slice(0, 4));
    if (j.daily.temperature_2m_max[i] != null) t[m].push(j.daily.temperature_2m_max[i]);
    p[m] += j.daily.precipitation_sum[i] ?? 0;
  });
  out[r.id] = {
    tmax: t.map((a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length)),
    rain: p.map((v) => Math.round(v / years.size)),
  };
  console.log(r.id, out[r.id]);
  await new Promise((s) => setTimeout(s, 400)); // freundlich zur API
}
writeFileSync(new URL("../src/data/climate.generated.json", import.meta.url), JSON.stringify(out, null, 1));
