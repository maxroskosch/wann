/** Eine Karten-Einheit: Land, Großregion oder Bundesland/Provinz. Felder kurz gehalten (Datei-Größe). */
export type Unit = {
  id: string;
  iso: string; // Land (ISO3)
  k: "c" | "r" | "a"; // country | region | admin1
  n: string; // Name
  c: string; // Landesname (de)
  pl: string | null; // Referenzort
  la: number;
  lo: number;
  t: number[]; // Tageshöchsttemperatur °C je Monat
  r: number[]; // Niederschlag mm je Monat
  d: number[]; // Regentage (>= 1 mm) je Monat
  s: (number | null)[]; // Sonnenstunden pro Tag
  wd: number[] | null;
  ks?: string; // Kitespot, an dem der Wind gemessen wurde // Windtage pro Monat (Tagesmittel >= ca. 10 Knoten)
  w: number[] | null; // Wassertemperatur °C (null = kein Meer in der Nähe)
  aa: 0 | 1 | 2; // Auswärtiges Amt: 0 keine, 1 Teilreisewarnung, 2 Reisewarnung
  src: [string, number] | null;
  pg: [0 | 1 | 2, ("ma" | "mp" | "yf" | "zk" | "z6" | "al")[]]; // Schwangerschaft: Stufe und Gründe
  ct: "EU" | "AF" | "AS" | "NA" | "SA" | "OC" | "AN" | null; // Kontinent
  tr?: Partial<Record<"beach" | "city" | "hike" | "round" | "kite" | "bike", number>>; // touristische Relevanz 1..3 je Profil // Messstation (Name, Entfernung km), sonst Modell (NASA POWER)
};
