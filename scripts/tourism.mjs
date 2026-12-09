// Liest data/tourism.txt und ordnet die Einstufungen den Karten-Einheiten zu.
// Rückgabe: { [unitId]: { beach?: n, city?: n, hike?: n, round?: n, cool?: n } }
import { readFileSync } from "node:fs";

export function loadTourism(units, path = "data/tourism.txt") {
  const out = {};
  const problems = [];
  let profile = null;
  for (const raw of readFileSync(path, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const sec = line.match(/^\[(\w+)\]$/);
    if (sec) { profile = sec[1]; continue; }
    const m = line.match(/^([A-Z]{3})(?::(.+?))?\s*=\s*(\d)$/);
    if (!m || !profile) { problems.push(`Zeile unlesbar: ${line}`); continue; }
    const [, iso, name, lvl] = m;
    const hits = name
      ? units.filter((u) => u.iso === iso && u.k !== "c" && u.n === name)
      : units.filter((u) => u.id === iso);
    if (!hits.length) { problems.push(`[${profile}] nicht gefunden: ${line}`); continue; }
    for (const u of hits) (out[u.id] ??= {})[profile] = +lvl;
  }
  return { tourism: out, problems };
}
