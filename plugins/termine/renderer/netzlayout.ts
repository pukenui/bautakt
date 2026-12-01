/** Abmessungen eines DIN-69900-Knotens im Übungsformat (E-20). */
export const KNOTEN = {
  breite: 200,
  hoehe: 66,
  zeile: 22,
  spalte: 270,
  reihe: 104,
  rand: 40,
} as const;

export interface LayoutKnoten {
  id: string;
  /** gespeicherte manuelle Position (überschreibt das Auto-Layout) */
  x: number | null;
  y: number | null;
  faz: number;
}

export interface LayoutKante {
  von: string;
  nach: string;
}

/**
 * Auto-Layout (Architektur 6): Spalte = Rang (längster Weg von einem Startknoten),
 * innerhalb der Spalte zuerst nach FAZ, dann Kreuzungsminimierung per Barycenter.
 */
export function netzLayout(
  knoten: readonly LayoutKnoten[],
  kanten: readonly LayoutKante[],
): Map<string, { x: number; y: number; manuell: boolean }> {
  const ids = knoten.map((k) => k.id);
  const vor = new Map<string, string[]>(ids.map((id) => [id, []]));
  const nach = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const k of kanten) {
    if (!vor.has(k.nach) || !nach.has(k.von)) continue;
    vor.get(k.nach)?.push(k.von);
    nach.get(k.von)?.push(k.nach);
  }

  const rang = raenge(ids, vor, nach);

  const faz = new Map(knoten.map((k) => [k.id, k.faz]));
  const eingabe = new Map(ids.map((id, i) => [id, i]));
  const spalten: string[][] = [];
  for (const id of ids) {
    const r = rang.get(id) ?? 0;
    (spalten[r] ??= []).push(id);
  }
  for (const s of spalten) {
    s?.sort(
      (a, b) =>
        (faz.get(a) ?? 0) - (faz.get(b) ?? 0) || (eingabe.get(a) ?? 0) - (eingabe.get(b) ?? 0),
    );
  }

  const pos = new Map<string, number>();
  const nummerieren = () => spalten.forEach((s) => s?.forEach((id, i) => pos.set(id, i)));
  nummerieren();
  const mittel = (liste: string[]) =>
    liste.length ? liste.reduce((sum, x) => sum + (pos.get(x) ?? 0), 0) / liste.length : null;
  for (let runde = 0; runde < 6; runde++) {
    const vorwaerts = runde % 2 === 0;
    const reihenfolge = vorwaerts ? spalten.slice(1) : spalten.slice(0, -1).reverse();
    for (const s of reihenfolge) {
      if (!s) continue;
      const wert = new Map(
        s.map((id) => [id, mittel((vorwaerts ? vor : nach).get(id) ?? []) ?? pos.get(id) ?? 0]),
      );
      s.sort((a, b) => (wert.get(a) ?? 0) - (wert.get(b) ?? 0));
      s.forEach((id, i) => pos.set(id, i));
    }
  }

  const ergebnis = new Map<string, { x: number; y: number; manuell: boolean }>();
  const manuell = new Map(knoten.map((k) => [k.id, k]));
  spalten.forEach((s, r) =>
    s?.forEach((id, i) => {
      const k = manuell.get(id);
      if (k && k.x !== null && k.y !== null) ergebnis.set(id, { x: k.x, y: k.y, manuell: true });
      else
        ergebnis.set(id, {
          x: KNOTEN.rand + r * KNOTEN.spalte,
          y: KNOTEN.rand + i * KNOTEN.reihe,
          manuell: false,
        });
    }),
  );
  return ergebnis;
}

/** Maße der Anordnung „Zeilen nach Gewerk“ (E-106). */
export const ZEILEN = {
  /** Breite der Beschriftungsspalte links (Farbstreifen + Name) */
  kopf: 170,
  /** Abstand oberhalb des ersten Knotens einer Zeile */
  innen: 19,
} as const;

export interface ZeilenKnoten {
  id: string;
  /** Gewerk-Name wie am Vorgang ('' = ohne Gewerk) */
  gewerk: string;
  /** gespeicherte waagerechte Position (netz_gx), null = automatisch */
  x: number | null;
  faz: number;
}

export interface GewerkBand<G> {
  gewerk: G;
  y: number;
  hoehe: number;
}

/**
 * Anordnung „Zeilen nach Gewerk“ (E-106): je Gewerk ein waagerechtes Band in der Reihenfolge
 * `baender` (Schlüssel = Gewerk-Name, Vergleich ohne Groß-/Kleinschreibung). Spalte = Rang wie
 * im freien Auto-Layout; liegen mehrere Knoten eines Gewerks in derselben Spalte, stehen sie
 * nach FAZ untereinander, das Band wird entsprechend höher. Gespeicherte waagerechte
 * Positionen überschreiben die Spalte, die Zeile bestimmt immer das Gewerk.
 */
export function gewerkZeilenLayout<G extends { name: string }>(
  knoten: readonly ZeilenKnoten[],
  kanten: readonly LayoutKante[],
  baender: readonly G[],
): {
  lage: Map<string, { x: number; y: number; manuell: boolean }>;
  baender: GewerkBand<G>[];
} {
  const ids = knoten.map((k) => k.id);
  const vor = new Map<string, string[]>(ids.map((id) => [id, []]));
  const nach = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const k of kanten) {
    if (!vor.has(k.nach) || !nach.has(k.von)) continue;
    vor.get(k.nach)?.push(k.von);
    nach.get(k.von)?.push(k.nach);
  }
  const rang = raenge(ids, vor, nach);
  const schluessel = (n: string) => n.trim().toLocaleLowerCase('de');
  const bandIndex = new Map(baender.map((b, i) => [schluessel(b.name), i]));

  // Zellen (Band × Spalte) mit ihren Knoten nach FAZ, dann Eingabereihenfolge
  const zellen = new Map<string, ZeilenKnoten[]>();
  knoten.forEach((k) => {
    const b = bandIndex.get(schluessel(k.gewerk)) ?? baender.length - 1;
    const z = `${b}|${rang.get(k.id) ?? 0}`;
    zellen.set(z, [...(zellen.get(z) ?? []), k]);
  });
  const zeilenJeBand = baender.map(() => 1);
  for (const [z, liste] of zellen) {
    liste.sort((a, b) => a.faz - b.faz);
    const b = Number(z.split('|')[0]);
    zeilenJeBand[b] = Math.max(zeilenJeBand[b] ?? 1, liste.length);
  }

  const ergebnis: GewerkBand<G>[] = [];
  let y = KNOTEN.rand;
  baender.forEach((g, i) => {
    const hoehe = (zeilenJeBand[i] ?? 1) * KNOTEN.reihe;
    ergebnis.push({ gewerk: g, y, hoehe });
    y += hoehe;
  });

  const lage = new Map<string, { x: number; y: number; manuell: boolean }>();
  for (const [z, liste] of zellen) {
    const [b, r] = z.split('|').map(Number) as [number, number];
    const band = ergebnis[b];
    liste.forEach((k, i) => {
      const manuell = k.x !== null;
      lage.set(k.id, {
        x: k.x ?? KNOTEN.rand + ZEILEN.kopf + r * KNOTEN.spalte,
        y: (band?.y ?? 0) + ZEILEN.innen + i * KNOTEN.reihe,
        manuell,
      });
    });
  }
  return { lage, baender: ergebnis };
}

/** Rang je Knoten: längster Weg von einem Startknoten (Kahn); Knoten in Zyklen bekommen Rang 0. */
function raenge(
  ids: readonly string[],
  vor: Map<string, string[]>,
  nach: Map<string, string[]>,
): Map<string, number> {
  const rang = new Map<string, number>(ids.map((id) => [id, 0]));
  const offen = new Map(ids.map((id) => [id, vor.get(id)?.length ?? 0]));
  const schlange = ids.filter((id) => offen.get(id) === 0);
  for (let i = 0; i < schlange.length; i++) {
    const id = schlange[i] as string;
    for (const n of nach.get(id) ?? []) {
      rang.set(n, Math.max(rang.get(n) ?? 0, (rang.get(id) ?? 0) + 1));
      const rest = (offen.get(n) ?? 1) - 1;
      offen.set(n, rest);
      if (rest === 0) schlange.push(n);
    }
  }

  return rang;
}

/** Anzahl der Kantenkreuzungen zwischen benachbarten Spalten (für Tests des Layouts). */
export function kreuzungen(
  lage: Map<string, { x: number; y: number }>,
  kanten: readonly LayoutKante[],
): number {
  let n = 0;
  const k = kanten
    .map((e) => ({ a: lage.get(e.von), b: lage.get(e.nach) }))
    .filter(
      (e): e is { a: { x: number; y: number }; b: { x: number; y: number } } => !!e.a && !!e.b,
    );
  for (let i = 0; i < k.length; i++) {
    for (let j = i + 1; j < k.length; j++) {
      const p = k[i] as (typeof k)[number];
      const q = k[j] as (typeof k)[number];
      if (p.a.x !== q.a.x || p.b.x !== q.b.x) continue;
      if ((p.a.y - q.a.y) * (p.b.y - q.b.y) < 0) n++;
    }
  }
  return n;
}
