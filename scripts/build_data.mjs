// Verbindet Referenzpunkte (data/points.json) mit den Klimawerten (data/climate.json)
// und schreibt das kompakte Datenpaket für die App nach public/data/units.json.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import countries from "i18n-iso-countries";
import de from "i18n-iso-countries/langs/de.json" with { type: "json" };

countries.registerLocale(de);
const pts = JSON.parse(readFileSync("data/points.json", "utf8"));
const clim = JSON.parse(readFileSync("data/climate.json", "utf8"));
let stations = {};
try { stations = JSON.parse(readFileSync("data/stations.json", "utf8")); } catch { console.warn("keine Stationsdaten, nur NASA POWER"); }

// Stationsmesswert bevorzugen, Lücken mit Modellwert füllen
const merge = (st, model) => model.map((v, i) => (st && st[i] != null ? st[i] : v));
const full = (a) => a && a.filter((v) => v != null).length >= 10;

// Inseln/Gebiete ohne touristische Relevanz
const DROP = /^(PGA|CLP|ATC|CSI|UMI|IOT|NZL-the-snares|NZL-three-kings-islands|NZL-kermadec-islands|CHN-paracel-islands|.*-99)$/;
const NAME_FIX = { "Autonome Madeira": "Madeira", "Autonome Azoren": "Azoren", "Canary Is.": "Kanaren", "Islas Baleares": "Balearen", "Andalucía": "Andalusien", "Cataluña": "Katalonien", "Toscana": "Toskana", "Sicilia": "Sizilien", "Sardegna": "Sardinien", "Puglia": "Apulien", "Lombardia": "Lombardei", "Piemonte": "Piemont", "Calabria": "Kalabrien", "Campania": "Kampanien" };

const out = [];
for (const p of pts) {
  if (DROP.test(p.id)) continue;
  const c = clim[p.id];
  if (!c) { console.warn("keine Klimadaten:", p.id); continue; }
  const st = stations[p.id];
  const country = (p.a2 && p.a2 !== "-99" && countries.getName(p.a2, "de")) || p.admin;
  let name = p.kind === "country" ? country : (p.name || country);
  name = NAME_FIX[name] ?? name;
  out.push({
    id: p.id, iso: p.iso, k: p.kind[0], n: name, c: country, pl: p.place, la: p.lat, lo: p.lon,
    t: merge(st?.tmax, c.tmax), r: merge(st?.rain, c.rain), d: merge(st?.rdays, c.rdays),
    s: full(st?.sun) ? merge(st.sun, c.sun) : c.sun,
    w: p.coast === false ? null : (c.water ?? null),
    src: st ? [st.name, st.dist_km] : null,
  });
}
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/units.json", JSON.stringify(out));
console.log(out.length, "Einheiten geschrieben,", out.filter((u) => u.src).length, "mit Messstation");
