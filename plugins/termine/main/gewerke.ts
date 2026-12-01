import { BautaktFehler, neueId, type BefehlDefinition, type Transaktion } from '@bautakt/kern';
import { z } from 'zod';
import {
  gewerkSchluessel,
  istFarbe,
  kuerzelVorschlag,
  naechsteFarbe,
  type GewerkZeile,
} from '../gemeinsam/gewerke.js';
import type { VorgangZeile } from '../gemeinsam/typen.js';

const fehler = (meldung: string) => new BautaktFehler('BEFEHL_DATEN', meldung);
const id = z.string().min(1);
const name = z.string().trim().min(1, 'Das Gewerk braucht einen Namen').max(200);
const kuerzel = z.string().trim().max(12, 'Das Kurzzeichen darf höchstens 12 Zeichen haben');
const farbe = z
  .string()
  .trim()
  .refine(istFarbe, 'Die Farbe muss als #rrggbb angegeben sein')
  .transform((f) => f.toLowerCase());

export function gewerkeLesen(tx: Pick<Transaktion, 'lesen'>): GewerkZeile[] {
  return tx.lesen<GewerkZeile>('SELECT * FROM t_gewerk ORDER BY reihenfolge');
}

function gewerkLesen(tx: Transaktion, gid: string): GewerkZeile {
  const g = tx.eins<GewerkZeile>('SELECT * FROM t_gewerk WHERE id = ?', gid);
  if (!g) throw new BautaktFehler('NICHT_GEFUNDEN', 'Das Gewerk gibt es nicht (mehr).');
  return g;
}

function pruefeEindeutig(tx: Transaktion, feld: 'name' | 'kuerzel', wert: string, ausser?: string) {
  if (!wert) return;
  const da = gewerkeLesen(tx).find(
    (g) => g.id !== ausser && gewerkSchluessel(g[feld]) === gewerkSchluessel(wert),
  );
  if (da)
    throw fehler(
      feld === 'name'
        ? `Das Gewerk „${da.name}“ gibt es schon.`
        : `Das Kurzzeichen „${da.kuerzel}“ hat schon das Gewerk „${da.name}“.`,
    );
}

/** Vorgänge (alle Pläne), deren Gewerk-Text zu diesem Namen gehört. */
function vorgaengeMitGewerk(tx: Transaktion, gewerk: string): VorgangZeile[] {
  const s = gewerkSchluessel(gewerk);
  return tx
    .lesen<VorgangZeile>("SELECT * FROM t_vorgang WHERE gewerk <> ''")
    .filter((v) => gewerkSchluessel(v.gewerk) === s);
}

/**
 * Sorgt dafür, dass ein Gewerk-Name in der Gewerkeliste steht (E-105): neue Namen am Vorgang
 * legen einen Eintrag mit Kurzzeichen- und Farbvorschlag an. Gibt den Namen in der Schreibweise
 * der Liste zurück ('' bleibt '').
 */
export function gewerkSicherstellen(tx: Transaktion, gewerk: string): string {
  const s = gewerkSchluessel(gewerk);
  if (!s) return '';
  const liste = gewerkeLesen(tx);
  const da = liste.find((g) => gewerkSchluessel(g.name) === s);
  if (da) return da.name;
  const neu = gewerk.trim().slice(0, 200);
  tx.einfuegen('t_gewerk', {
    id: neueId(),
    name: neu,
    kuerzel: kuerzelVorschlag(
      neu,
      liste.map((g) => g.kuerzel),
    ),
    farbe: naechsteFarbe(liste.map((g) => g.farbe)),
    reihenfolge: (liste.at(-1)?.reihenfolge ?? 0) + 1,
  });
  return neu;
}

type Def = BefehlDefinition<never>;
const def = <T>(d: BefehlDefinition<T>) => d as unknown as Def;

/** Befehle der Gewerkeliste (E-105). */
export const GEWERK_BEFEHLE: Def[] = [
  def({
    name: 'gewerk.anlegen',
    titel: 'Gewerk anlegen',
    schema: z.object({ name, kuerzel: kuerzel.optional(), farbe: farbe.optional() }),
    ausfuehren(tx, d) {
      pruefeEindeutig(tx, 'name', d.name);
      const liste = gewerkeLesen(tx);
      const k =
        d.kuerzel ||
        kuerzelVorschlag(
          d.name,
          liste.map((g) => g.kuerzel),
        );
      pruefeEindeutig(tx, 'kuerzel', k);
      tx.einfuegen('t_gewerk', {
        id: neueId(),
        name: d.name,
        kuerzel: k,
        farbe: d.farbe ?? naechsteFarbe(liste.map((g) => g.farbe)),
        reihenfolge: (liste.at(-1)?.reihenfolge ?? 0) + 1,
      });
    },
  }),
  def({
    name: 'gewerk.aendern',
    titel: 'Gewerk ändern',
    schema: z.object({
      id,
      name: name.optional(),
      kuerzel: kuerzel.optional(),
      farbe: farbe.optional(),
    }),
    ausfuehren(tx, d) {
      const g = gewerkLesen(tx, d.id);
      if (d.name !== undefined && d.name !== g.name) {
        pruefeEindeutig(tx, 'name', d.name, g.id);
        // Umbenennen gilt für alle Vorgänge aller Pläne (ein Undo-Schritt)
        for (const v of vorgaengeMitGewerk(tx, g.name))
          tx.aendern('t_vorgang', v.id, { gewerk: d.name });
        tx.aendern('t_gewerk', g.id, { name: d.name });
      }
      if (d.kuerzel !== undefined && d.kuerzel !== g.kuerzel) {
        pruefeEindeutig(tx, 'kuerzel', d.kuerzel, g.id);
        tx.aendern('t_gewerk', g.id, { kuerzel: d.kuerzel });
      }
      if (d.farbe !== undefined && d.farbe !== g.farbe)
        tx.aendern('t_gewerk', g.id, { farbe: d.farbe });
    },
  }),
  def({
    name: 'gewerk.verschieben',
    titel: 'Gewerk verschieben',
    schema: z.object({ id, richtung: z.enum(['hoch', 'runter']) }),
    ausfuehren(tx, d) {
      const liste = gewerkeLesen(tx);
      const i = liste.findIndex((g) => g.id === d.id);
      if (i < 0) throw new BautaktFehler('NICHT_GEFUNDEN', 'Das Gewerk gibt es nicht (mehr).');
      const g = liste[i] as GewerkZeile;
      const anderer = liste[d.richtung === 'hoch' ? i - 1 : i + 1];
      if (!anderer) return;
      tx.aendern('t_gewerk', g.id, { reihenfolge: anderer.reihenfolge });
      tx.aendern('t_gewerk', anderer.id, { reihenfolge: g.reihenfolge });
    },
  }),
  def({
    name: 'gewerk.loeschen',
    titel: 'Gewerk löschen',
    schema: z.object({ id }),
    ausfuehren(tx, d) {
      const g = gewerkLesen(tx, d.id);
      // Die Vorgänge verlieren das Gewerk (wie Orte, E-67); Rückgängig stellt alles wieder her
      for (const v of vorgaengeMitGewerk(tx, g.name)) tx.aendern('t_vorgang', v.id, { gewerk: '' });
      tx.loeschen('t_gewerk', g.id);
    },
  }),
  def({
    name: 'gewerk.zuordnen',
    titel: 'Gewerk zuordnen',
    schema: z.object({
      /** Gewerk aus der Liste; null = ohne Gewerk */
      gewerkId: id.nullable(),
      vorgaenge: z.array(id).min(1),
    }),
    ausfuehren(tx, d) {
      const gewerk = d.gewerkId ? gewerkLesen(tx, d.gewerkId).name : '';
      for (const vid of d.vorgaenge) {
        const v = tx.eins<VorgangZeile>('SELECT * FROM t_vorgang WHERE id = ?', vid);
        if (!v) throw new BautaktFehler('NICHT_GEFUNDEN', 'Der Vorgang existiert nicht (mehr).');
        if (v.gewerk !== gewerk) tx.aendern('t_vorgang', v.id, { gewerk });
      }
    },
  }),
];
