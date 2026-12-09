import type { Dest } from "../data/climate";

export type Prefs = {
  tMin: number; // gewünschte Tageshöchsttemperatur, untere Grenze
  tMax: number; // obere Grenze
  rainMax: number; // max. Niederschlag pro Monat in mm
  weight: number; // 0 = nur Regen zählt, 1 = nur Temperatur zählt
};

export type Rating = "best" | "good" | "bad";

export const PRESETS: { id: string; label: string; emoji: string; prefs: Prefs }[] = [
  { id: "beach", label: "Strand", emoji: "🏖️", prefs: { tMin: 26, tMax: 33, rainMax: 70, weight: 0.5 } },
  { id: "city", label: "Städtetrip", emoji: "🏛️", prefs: { tMin: 16, tMax: 27, rainMax: 80, weight: 0.5 } },
  { id: "hike", label: "Wandern", emoji: "🥾", prefs: { tMin: 12, tMax: 25, rainMax: 70, weight: 0.45 } },
  { id: "round", label: "Rundreise", emoji: "🧭", prefs: { tMin: 20, tMax: 31, rainMax: 100, weight: 0.5 } },
  { id: "cool", label: "Kühl & klar", emoji: "🌌", prefs: { tMin: -8, tMax: 10, rainMax: 90, weight: 0.6 } },
];

export const DEFAULT_PREFS: Prefs = PRESETS[0].prefs;

/** Toleranz in °C außerhalb des Wunschbereichs, bis der Temperaturscore 0 erreicht. */
const TEMP_FALLOFF = 7;

export function tempScore(t: number, p: Prefs) {
  if (t >= p.tMin && t <= p.tMax) return 1;
  const d = t < p.tMin ? p.tMin - t : t - p.tMax;
  return Math.max(0, 1 - d / TEMP_FALLOFF);
}

export function rainScore(r: number, p: Prefs) {
  if (r <= p.rainMax) return 1;
  // weich auslaufend: bei ca. 2,5x Grenze ist der Score 0
  const span = p.rainMax * 1.5 + 30;
  return Math.max(0, 1 - (r - p.rainMax) / span);
}

/** Gewichteter geometrischer Mittelwert: ein komplett verfehltes Kriterium zieht den Monat runter. */
export function monthScore(d: Dest, m: number, p: Prefs) {
  const t = tempScore(d.tmax[m], p);
  const r = rainScore(d.rain[m], p);
  const eps = 0.02;
  const w = p.weight;
  return Math.pow(Math.max(t, eps), w) * Math.pow(Math.max(r, eps), 1 - w);
}

export function rate(score: number): Rating {
  if (score >= 0.8) return "best";
  if (score >= 0.5) return "good";
  return "bad";
}

export const RATING_LABEL: Record<Rating, string> = {
  best: "Beste Reisezeit",
  good: "Gute Reisezeit",
  bad: "Schlechte Reisezeit",
};

export const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export const MONTHS_LONG = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

/** Fasst beste Monate als lesbare Spannen zusammen, z.B. "Nov – Mär, Jul". Berücksichtigt Jahreswechsel. */
export function monthRanges(flags: boolean[]): string {
  if (flags.every(Boolean)) return "ganzjährig";
  if (!flags.some(Boolean)) return "keine";
  // Startpunkt: erster Monat nach einem "false", damit Spannen über den Jahreswechsel zusammenhängen
  const start = flags.findIndex((f, i) => !f && flags[(i + 1) % 12]) + 1;
  const out: string[] = [];
  let i = 0;
  while (i < 12) {
    const idx = (start + i) % 12;
    if (flags[idx]) {
      let j = i;
      while (j + 1 < 12 && flags[(start + j + 1) % 12]) j++;
      const a = MONTHS[idx];
      const b = MONTHS[(start + j) % 12];
      out.push(a === b ? a : `${a} – ${b}`);
      i = j + 1;
    } else i++;
  }
  return out.join(", ");
}
