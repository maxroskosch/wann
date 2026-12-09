import type { Unit } from "../data/types";

export type Weight = 0 | 1 | 2; // egal, wichtig, sehr wichtig

export type Profile = "beach" | "city" | "hike" | "round" | "kite" | "bike";

export type Prefs = {
  base: Profile; // Reiseprofil, bestimmt die touristischen Empfehlungen im Ranking
  tMin: number; // Wunsch Tageshöchsttemperatur von
  tMax: number; // bis
  rainMax: number; // mm pro Monat
  rdaysMax: number; // Regentage pro Monat
  sunMin: number; // Sonnenstunden pro Tag
  waterMin: number; // Wassertemperatur °C
  windMin: number; // Windtage pro Monat (Tagesmittel >= ca. 10 Knoten)
  w: { temp: Weight; rain: Weight; sun: Weight; water: Weight; wind: Weight };
};

export type Rating = "best" | "good" | "bad";

export const PRESETS: { id: Profile; label: string; emoji: string; prefs: Prefs }[] = [
  { id: "beach", label: "Strand", emoji: "🏖️", prefs: { base: "beach", tMin: 24, tMax: 35, rainMax: 120, rdaysMax: 12, sunMin: 6, waterMin: 23, windMin: 10, w: { temp: 2, rain: 1, sun: 1, water: 2, wind: 0 } } },
  { id: "city", label: "Städtetrip", emoji: "🏛️", prefs: { base: "city", tMin: 12, tMax: 30, rainMax: 120, rdaysMax: 14, sunMin: 4, waterMin: 20, windMin: 10, w: { temp: 2, rain: 1, sun: 1, water: 0, wind: 0 } } },
  { id: "hike", label: "Wandern", emoji: "🥾", prefs: { base: "hike", tMin: 8, tMax: 27, rainMax: 120, rdaysMax: 13, sunMin: 4, waterMin: 20, windMin: 10, w: { temp: 2, rain: 2, sun: 1, water: 0, wind: 0 } } },
  { id: "round", label: "Rundreise", emoji: "🧭", prefs: { base: "round", tMin: 18, tMax: 34, rainMax: 160, rdaysMax: 15, sunMin: 5, waterMin: 22, windMin: 10, w: { temp: 2, rain: 2, sun: 1, water: 0, wind: 0 } } },
  { id: "kite", label: "Kitesurfen", emoji: "🪁", prefs: { base: "kite", tMin: 20, tMax: 35, rainMax: 120, rdaysMax: 12, sunMin: 6, waterMin: 20, windMin: 12, w: { temp: 1, rain: 1, sun: 1, water: 1, wind: 2 } } },
  { id: "bike", label: "Rennrad", emoji: "🚴", prefs: { base: "bike", tMin: 15, tMax: 28, rainMax: 80, rdaysMax: 8, sunMin: 6, waterMin: 20, windMin: 10, w: { temp: 2, rain: 2, sun: 1, water: 0, wind: 0 } } },
];
export const DEFAULT_PREFS = PRESETS[0].prefs;

// ---------- Zeit: stufenloser Jahresschieber ----------
export const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export const MONTHS_LONG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

/** Tag im Jahr (0..364) -> Monatsposition (0..12), Monatsmitte = i + 0,5 */
export function dayToPos(day: number) {
  let m = 11;
  while (m > 0 && CUM[m] > day) m--;
  return m + (day - CUM[m] + 0.5) / DIM[m];
}
export function dayLabel(day: number) {
  let m = 11;
  while (m > 0 && CUM[m] > day) m--;
  return `${day - CUM[m] + 1}. ${MONTHS_LONG[m]}`;
}
export function monthMidDay(m: number) {
  return CUM[m] + Math.floor(DIM[m] / 2);
}
export function dayToMonth(day: number) {
  return Math.min(11, Math.floor(dayToPos(day)));
}

/** Lineare Interpolation zwischen Monatsmitten (zyklisch über den Jahreswechsel). */
export function at(arr: (number | null)[], pos: number): number | null {
  const x = pos - 0.5;
  const i0 = ((Math.floor(x) % 12) + 12) % 12;
  const i1 = (i0 + 1) % 12;
  const f = x - Math.floor(x);
  const a = arr[i0], b = arr[i1];
  if (a == null || b == null) return a ?? b ?? null;
  return a + (b - a) * f;
}

export type Values = { t: number; r: number; d: number; s: number | null; w: number | null; wd: number | null };
export function valuesAt(u: Unit, pos: number): Values {
  return { t: at(u.t, pos)!, r: at(u.r, pos)!, d: at(u.d, pos)!, s: at(u.s, pos), w: u.w ? at(u.w, pos) : null, wd: u.wd ? at(u.wd, pos) : null };
}

// ---------- Teil-Scores (0..1) ----------
const below = (v: number, max: number, span: number) => (v <= max ? 1 : Math.max(0, 1 - (v - max) / span));
const above = (v: number, min: number, span: number) => (v >= min ? 1 : Math.max(0, 1 - (min - v) / span));

export function partScores(v: Values, p: Prefs) {
  const temp = v.t < p.tMin ? above(v.t, p.tMin, 8) : below(v.t, p.tMax, 8);
  const rain = Math.min(below(v.r, p.rainMax, p.rainMax * 1.5 + 30), below(v.d, p.rdaysMax, Math.max(6, p.rdaysMax)));
  const sun = v.s == null ? 0.7 : above(v.s, p.sunMin, Math.max(3, p.sunMin * 0.6));
  // Kein Meer in Reichweite: wer Wasser will, bekommt hier höchstens "gut"
  const water = v.w == null ? 0.4 : above(v.w, p.waterMin, 6);
  const wind = v.wd == null ? 0.5 : above(v.wd, p.windMin, Math.max(5, p.windMin * 0.6));
  return { temp, rain, sun, water, wind };
}

/** Gewichteter geometrischer Mittelwert: ein klar verfehltes Kriterium zieht den Wert spürbar runter. */
export function score(v: Values, p: Prefs) {
  const s = partScores(v, p);
  let num = 0, den = 0;
  (Object.keys(s) as (keyof typeof s)[]).forEach((k) => {
    const w = p.w[k];
    if (!w) return;
    num += w * Math.log(Math.max(s[k], 0.02));
    den += w;
  });
  return den ? Math.exp(num / den) : 1;
}

export function rate(sc: number): Rating {
  return sc >= 0.8 ? "best" : sc >= 0.5 ? "good" : "bad";
}
export const RATING_LABEL: Record<Rating, string> = { best: "Beste Reisezeit", good: "Gute Reisezeit", bad: "Schlechte Reisezeit" };

/** Fasst Monate zu lesbaren Spannen zusammen (über den Jahreswechsel hinweg). */
export function monthRanges(flags: boolean[]): string {
  if (flags.every(Boolean)) return "ganzjährig";
  if (!flags.some(Boolean)) return "keine";
  const start = flags.findIndex((f, i) => !f && flags[(i + 1) % 12]) + 1;
  const out: string[] = [];
  let i = 0;
  while (i < 12) {
    const idx = (start + i) % 12;
    if (flags[idx]) {
      let j = i;
      while (j + 1 < 12 && flags[(start + j + 1) % 12]) j++;
      const a = MONTHS[idx], b = MONTHS[(start + j) % 12];
      out.push(a === b ? a : `${a} bis ${b}`);
      i = j + 1;
    } else i++;
  }
  return out.join(", ");
}

/** Rang-Score für die Top 10: Wetter dominiert, touristische Relevanz (1..3) gewichtet mit. */
export function rankScore(weather: number, tourism: number) {
  return weather * (0.7 + 0.1 * tourism);
}

export const samePrefs = (a: Prefs, b: Prefs) => JSON.stringify(a) === JSON.stringify(b);
