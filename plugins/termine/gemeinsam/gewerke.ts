/**
 * Gewerke je Projekt (E-105): Name, Kurzzeichen, Farbe, Reihenfolge. Vorgänge verweisen über
 * den Namen (Feld `gewerk`). Reine Logik ohne UI, von Main und Renderer genutzt.
 */

export interface GewerkZeile {
  id: string;
  name: string;
  kuerzel: string;
  /** Farbe als #rrggbb */
  farbe: string;
  reihenfolge: number;
}

/** Gewerk, wie es Netzplan, Legende und Listen anzeigen (auch für Namen ohne Listeneintrag). */
export interface GewerkAnzeige {
  /** ID aus der Gewerkeliste; null = Name nur am Vorgang (oder „ohne Gewerk“) */
  id: string | null;
  /** Name wie am Vorgang; '' = ohne Gewerk */
  name: string;
  kuerzel: string;
  farbe: string;
}

/** Farbe für Vorgänge ohne Gewerk. */
export const OHNE_GEWERK_FARBE = '#4a4a46';

/** Farbvorschläge für neue Gewerke (gut unterscheidbar, auf Weiß lesbar). */
export const GEWERK_FARBEN = [
  '#1f5fa8',
  '#2e7d32',
  '#8e44ad',
  '#e07b00',
  '#00838f',
  '#6d4c41',
  '#c2185b',
  '#5d6d7e',
  '#c0392b',
  '#7b4fa3',
  '#1f8a8a',
  '#8a5a2b',
] as const;

/** Vergleichsschlüssel eines Gewerknamens (ohne Leerzeichen am Rand, ohne Groß-/Kleinschreibung). */
export function gewerkSchluessel(name: string): string {
  return name.trim().toLocaleLowerCase('de');
}

/**
 * Feste Farbe zu einem Namen (bisherige Farbe des Liniendiagramms, E-68). Dient als Vorbelegung
 * bei der Migration und für Namen ohne Listeneintrag.
 */
export function gewerkFarbe(gewerk: string): string {
  if (!gewerk.trim()) return OHNE_GEWERK_FARBE;
  let h = 0;
  for (const z of gewerk.trim().toLowerCase()) h = (h * 31 + z.charCodeAt(0)) >>> 0;
  return GEWERK_FARBEN[h % 8] ?? OHNE_GEWERK_FARBE;
}

/** Nächste noch nicht verwendete Vorschlagsfarbe. */
export function naechsteFarbe(vorhanden: readonly string[]): string {
  const belegt = new Set(vorhanden.map((f) => f.toLowerCase()));
  return (
    GEWERK_FARBEN.find((f) => !belegt.has(f)) ??
    GEWERK_FARBEN[vorhanden.length % GEWERK_FARBEN.length] ??
    OHNE_GEWERK_FARBE
  );
}

/**
 * Kurzzeichen-Vorschlag: Anfangsbuchstaben der Wörter (bis 3), bei einem Wort die ersten
 * zwei Buchstaben; bei Doppelung mit angehängter Zahl. Beispiel: „Termine & Kosten“ → „TK“.
 */
export function kuerzelVorschlag(name: string, vorhanden: readonly string[] = []): string {
  const woerter = name
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => w.trim())
    .filter(Boolean);
  let k =
    woerter.length >= 2
      ? woerter
          .slice(0, 3)
          .map((w) => w[0])
          .join('')
      : (woerter[0] ?? '').slice(0, 2);
  k = k.toLocaleUpperCase('de') || 'G';
  const belegt = new Set(vorhanden.map((x) => x.toLocaleUpperCase('de')));
  if (!belegt.has(k)) return k;
  for (let i = 2; ; i++) if (!belegt.has(`${k}${i}`)) return `${k}${i}`;
}

/** Verschiedene Gewerknamen aus Vorgängen (erste Schreibweise gewinnt), in Fundreihenfolge. */
export function gewerkNamenAusVorgaengen(namen: readonly string[]): string[] {
  const gesehen = new Map<string, string>();
  for (const n of namen) {
    const s = gewerkSchluessel(n);
    if (s && !gesehen.has(s)) gesehen.set(s, n.trim());
  }
  return [...gesehen.values()];
}

/** Gewerkeliste in Reihenfolge. */
export function gewerkeSortiert(gewerke: readonly GewerkZeile[]): GewerkZeile[] {
  return [...gewerke].sort(
    (a, b) => a.reihenfolge - b.reihenfolge || a.name.localeCompare(b.name, 'de'),
  );
}

/** Anzeige-Gewerk zu einem Namen am Vorgang. */
export function gewerkZu(gewerke: readonly GewerkZeile[], name: string): GewerkAnzeige {
  const s = gewerkSchluessel(name);
  if (!s) return { id: null, name: '', kuerzel: '', farbe: OHNE_GEWERK_FARBE };
  const g = gewerke.find((x) => gewerkSchluessel(x.name) === s);
  if (g) return { id: g.id, name: g.name, kuerzel: g.kuerzel, farbe: g.farbe };
  return { id: null, name: name.trim(), kuerzel: '', farbe: gewerkFarbe(name) };
}

/**
 * Gewerke in Anzeigereihenfolge für die übergebenen Vorgangs-Gewerke (E-106): zuerst die
 * Listeneinträge in ihrer Reihenfolge, dann Namen ohne Listeneintrag (alphabetisch), zuletzt
 * „ohne Gewerk“. Mit `nurBelegte` nur Gewerke, die mindestens ein Vorgang trägt.
 */
export function gewerkReihenfolge(
  gewerke: readonly GewerkZeile[],
  vorgangsGewerke: readonly string[],
  nurBelegte = true,
): GewerkAnzeige[] {
  const belegt = new Set(vorgangsGewerke.map(gewerkSchluessel));
  const liste = gewerkeSortiert(gewerke)
    .filter((g) => !nurBelegte || belegt.has(gewerkSchluessel(g.name)))
    .map((g) => gewerkZu(gewerke, g.name));
  const bekannt = new Set(gewerke.map((g) => gewerkSchluessel(g.name)));
  const fremd = gewerkNamenAusVorgaengen(vorgangsGewerke)
    .filter((n) => !bekannt.has(gewerkSchluessel(n)))
    .sort((a, b) => a.localeCompare(b, 'de'))
    .map((n) => gewerkZu(gewerke, n));
  const ohne = belegt.has('') ? [gewerkZu(gewerke, '')] : [];
  return [...liste, ...fremd, ...ohne];
}

/** Gültige Farbe #rrggbb? */
export function istFarbe(f: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(f);
}

/** Helle Tönung einer Farbe für Flächen (Anteil 0…1 der Farbe, Rest Weiß). */
export function aufgehellt(farbe: string, anteil: number): string {
  if (!istFarbe(farbe)) return farbe;
  const n = Number.parseInt(farbe.slice(1), 16);
  const k = (v: number) =>
    Math.round(255 - (255 - v) * anteil)
      .toString(16)
      .padStart(2, '0');
  return `#${k((n >> 16) & 255)}${k((n >> 8) & 255)}${k(n & 255)}`;
}
