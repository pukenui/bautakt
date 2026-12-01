import { ProjektSitzung, Projektdatei, migrationenAusfuehren } from '@bautakt/kern';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  aufgehellt,
  gewerkFarbe,
  gewerkReihenfolge,
  gewerkZu,
  kuerzelVorschlag,
  naechsteFarbe,
} from '../gemeinsam/gewerke.js';
import type { GewerkZeile, PlanDaten } from '../gemeinsam/typen.js';
import { terminePlugin } from '../main/index.js';
import { MIGRATIONEN } from '../migrations/index.js';
import { gewerkZeilenLayout, KNOTEN, ZEILEN } from '../renderer/netzlayout.js';

const ordner: string[] = [];
afterEach(() => ordner.splice(0).forEach((o) => fs.rmSync(o, { recursive: true, force: true })));

function tempPfad() {
  const o = fs.mkdtempSync(path.join(os.tmpdir(), 'bautakt-gewerke-'));
  ordner.push(o);
  return path.join(o, 'p.bautakt');
}
const optionen = { appVersion: 'test', autosaveMs: 0, plugins: [terminePlugin] };

function umgebung(projektstart = '2026-11-12') {
  const s = ProjektSitzung.neu(tempPfad(), 'P', optionen);
  const befehl = (name: string, daten: unknown) => s.befehl({ plugin: 'termine', name, daten });
  const eingefuegt = (name: string, daten: unknown, tabelle: string) =>
    befehl(name, daten).aenderungen.find((a) => a.art === 'einfuegen' && a.tabelle === tabelle)
      ?.id ?? '';
  const planId = eingefuegt('plan.anlegen', { name: 'F.1 Netzplan', projektstart }, 't_plan');
  const daten = () => s.abfrage('termine', 'plan', { planId }) as PlanDaten;
  const gewerke = () => s.abfrage('termine', 'gewerke', undefined) as GewerkZeile[];
  const gewerk = (name: string) => gewerke().find((g) => g.name === name);
  const vorgang = (nr: string) => daten().vorgaenge.find((v) => v.nr === nr);
  return { s, befehl, eingefuegt, planId, daten, gewerke, gewerk, vorgang };
}

// R-13 (docs/referenzbeispiele.md): F.1 Netzplan Planungsphase 1 mit sieben Gewerken
const GEWERKE: [string, string][] = [
  ['Gesamtteam', '#5f6b7a'],
  ['Architektur', '#2f6fb3'],
  ['Tragwerk', '#8a5a2b'],
  ['TGA Heizen/Kühlen', '#c0392b'],
  ['TGA Lüften/Kühlen', '#1f8a8a'],
  ['Nachhaltigkeit', '#3a8f3a'],
  ['Termine & Kosten', '#7b4fa3'],
];
/** Nr, Name, Gewerk, Dauer, Vorgänger, [FAZ, FEZ, SAZ, SEZ, GP, FP] */
const F1: [string, string, string, number, string, number[]][] = [
  ['1', 'Kick-off, Analyse Bedarfsplan', 'Gesamtteam', 2, '', [0, 2, 0, 2, 0, 0]],
  ['2', 'F.1 Rollen, Aufgaben, Infobedarfe', 'Termine & Kosten', 2, '1', [2, 4, 8, 10, 6, 5]],
  ['3', 'Raumprogramm, Funktionsschema', 'Architektur', 3, '1', [2, 5, 2, 5, 0, 0]],
  ['4', 'Tragwerksvarianten, Raster', 'Tragwerk', 4, '3', [5, 9, 6, 10, 1, 0]],
  ['5', 'Umweltziel EU-Taxonomie, DNSH', 'Nachhaltigkeit', 2, '1', [2, 4, 8, 10, 6, 5]],
  ['6', 'Entwurf Grundriss, Lageplan, Schnitt', 'Architektur', 4, '3', [5, 9, 5, 9, 0, 0]],
  ['7', 'D.2 Volumenstrom', 'TGA Lüften/Kühlen', 2, '3', [5, 7, 10, 12, 5, 3]],
  ['8', 'Heiz- und Kühllast', 'TGA Heizen/Kühlen', 3, '6', [9, 12, 9, 12, 0, 0]],
  ['9', 'Jour fixe 1: Gesamtkonzept', 'Gesamtteam', 1, '2; 4; 5; 6', [9, 10, 10, 11, 1, 0]],
  ['10', 'D.3/D.4 Zentrale, Konzept', 'TGA Lüften/Kühlen', 3, '7; 9', [10, 13, 12, 15, 2, 1]],
  ['11', 'Heiz-/Kühlkonzept', 'TGA Heizen/Kühlen', 3, '8; 9', [12, 15, 12, 15, 0, 0]],
  ['12', 'Tragwerkskonzept ausarbeiten', 'Tragwerk', 4, '9', [10, 14, 11, 15, 1, 0]],
  ['13', 'Fassaden-/Gestaltungskonzept', 'Architektur', 4, '9', [10, 14, 11, 15, 1, 1]],
  ['14', 'F.3a Flächen DIN 277', 'Termine & Kosten', 2, '9', [10, 12, 13, 15, 3, 3]],
  ['15', 'D.5 Kanalführung', 'TGA Lüften/Kühlen', 3, '10; 12', [14, 17, 19, 22, 5, 5]],
  [
    '16',
    'Variantenvergleiche Ökobilanz',
    'Nachhaltigkeit',
    4,
    '11; 12; 13',
    [15, 19, 16, 20, 1, 1],
  ],
  ['17', 'F.2 Projektterminplan', 'Termine & Kosten', 4, '12', [14, 18, 18, 22, 4, 4]],
  [
    '18',
    'F.3b Kostenschätzung, BKI',
    'Termine & Kosten',
    5,
    '10; 11; 12; 13; 14',
    [15, 20, 15, 20, 0, 0],
  ],
  ['19', 'CO₂-Preis-Aufschlag', 'Nachhaltigkeit', 2, '16; 18', [20, 22, 20, 22, 0, 0]],
  ['20', 'Jour fixe 2: Schnittstellen', 'Gesamtteam', 1, '15; 17; 19', [22, 23, 22, 23, 0, 0]],
  ['21', 'Finalisieren, Protokolle', 'Gesamtteam', 2, '20', [23, 25, 23, 25, 0, 0]],
  ['22', 'M3 Abgabestand fertig', 'Gesamtteam', 0, '21', [25, 25, 25, 25, 0, 0]],
];

/** Baut den F.1-Netzplan wie in der App: Gewerke, Vorgänge, Vorgänger-Spalte. */
function f1Aufbauen() {
  const u = umgebung();
  u.befehl('plan.aendern', { id: u.planId, soll_ende: '2026-12-18' });
  for (const [name, farbe] of GEWERKE) u.befehl('gewerk.anlegen', { name, farbe });
  for (const [, name, gewerk, dauer] of F1) {
    const id = u.eingefuegt(
      'vorgang.anlegen',
      { planId: u.planId, typ: dauer === 0 ? 'meilenstein' : 'vorgang', name, dauer },
      't_vorgang',
    );
    u.befehl('vorgang.aendern', {
      id,
      felder: { gewerk, quelle_annahme: 'F.1 Netzplan Phase 1 (Beispiel)' },
    });
  }
  for (const [nr, , , , vg] of F1)
    if (vg) u.befehl('vorgaenger.setzen', { nachId: u.vorgang(nr)?.id, text: vg });
  return u;
}

describe('Gewerke: reine Logik (E-105)', () => {
  it('Kurzzeichen, Farben, Zuordnung über den Namen', () => {
    expect(kuerzelVorschlag('Termine & Kosten')).toBe('TK');
    expect(kuerzelVorschlag('TGA Heizen/Kühlen')).toBe('THK');
    expect(kuerzelVorschlag('Architektur')).toBe('AR');
    expect(kuerzelVorschlag('Architektur', ['ar'])).toBe('AR2');
    expect(naechsteFarbe(['#1F5FA8'])).toBe('#2e7d32');
    expect(aufgehellt('#000000', 0.25)).toBe('#bfbfbf');
    const liste = [{ id: 'a', name: 'Rohbau', kuerzel: 'RB', farbe: '#123456', reihenfolge: 1 }];
    expect(gewerkZu(liste, ' rohbau ')).toEqual({
      id: 'a',
      name: 'Rohbau',
      kuerzel: 'RB',
      farbe: '#123456',
    });
    expect(gewerkZu(liste, 'Elektro')).toMatchObject({ id: null, farbe: gewerkFarbe('Elektro') });
    // Listeneinträge in Reihenfolge, dann fremde Namen, „ohne Gewerk“ zuletzt
    expect(gewerkReihenfolge(liste, ['', 'Elektro', 'rohbau']).map((g) => g.name)).toEqual([
      'Rohbau',
      'Elektro',
      '',
    ]);
    expect(gewerkReihenfolge(liste, [''], true).map((g) => g.name)).toEqual(['']);
    expect(gewerkReihenfolge(liste, [], false).map((g) => g.name)).toEqual(['Rohbau']);
  });
});

describe('R-13 F.1 Netzplan mit Gewerken über die Befehle', () => {
  it('Sollwerte, Projektdauer 25 AT, Soll-Ende 18.12. → 2 AT Reserve', () => {
    const u = f1Aufbauen();
    const d = u.daten();
    if (!d.berechnung.ok) throw new Error(d.berechnung.fehler);
    expect(d.beziehungen).toHaveLength(36);
    for (const [nr, , gewerk, , , [faz, fez, saz, sez, gp, fp]] of F1) {
      const v = u.vorgang(nr);
      expect(v?.gewerk).toBe(gewerk);
      expect(d.berechnung.termine[v?.id ?? ''], `Vorgang ${nr}`).toMatchObject({
        faz,
        fez,
        saz,
        sez,
        gp,
        fp,
        kritisch: gp === 0,
      });
    }
    expect(d.berechnung.projektende).toBe(25);
    expect(d.berechnung.projektendeDatum).toBe('2026-12-16');
    expect(d.berechnung.sollEnde).toBe(27);
    expect(d.berechnung.abweichungSollEnde).toBe(-2);
    expect(d.gewerke.map((g) => [g.name, g.kuerzel, g.farbe])).toEqual([
      ['Gesamtteam', 'GE', '#5f6b7a'],
      ['Architektur', 'AR', '#2f6fb3'],
      ['Tragwerk', 'TR', '#8a5a2b'],
      ['TGA Heizen/Kühlen', 'THK', '#c0392b'],
      ['TGA Lüften/Kühlen', 'TLK', '#1f8a8a'],
      ['Nachhaltigkeit', 'NA', '#3a8f3a'],
      ['Termine & Kosten', 'TK', '#7b4fa3'],
    ]);
    u.s.schliessen();
  });

  it('Zeilen nach Gewerk: Bänder in Listenreihenfolge, Spalten wie im Beispiel', () => {
    const u = f1Aufbauen();
    const d = u.daten();
    if (!d.berechnung.ok) throw new Error(d.berechnung.fehler);
    const t = d.berechnung.termine;
    const baender = gewerkReihenfolge(
      d.gewerke,
      d.vorgaenge.map((v) => v.gewerk),
    );
    const { lage, baender: b } = gewerkZeilenLayout(
      d.vorgaenge.map((v) => ({
        id: v.id,
        gewerk: v.gewerk,
        x: v.netz_gx,
        faz: t[v.id]?.faz ?? 0,
      })),
      d.beziehungen.map((x) => ({ von: x.von_id, nach: x.nach_id })),
      baender,
    );
    expect(b.map((x) => [x.gewerk.name, x.hoehe / KNOTEN.reihe])).toEqual([
      ['Gesamtteam', 1],
      ['Architektur', 1],
      ['Tragwerk', 1],
      ['TGA Heizen/Kühlen', 1],
      ['TGA Lüften/Kühlen', 1],
      ['Nachhaltigkeit', 1],
      ['Termine & Kosten', 2], // 17 und 18 in derselben Spalte
    ]);
    const spalte = (nr: string) =>
      ((lage.get(u.vorgang(nr)?.id ?? '')?.x ?? NaN) - KNOTEN.rand - ZEILEN.kopf) / KNOTEN.spalte;
    const band = (nr: string) => {
      const y = lage.get(u.vorgang(nr)?.id ?? '')?.y ?? NaN;
      return b.findIndex((x) => y >= x.y && y < x.y + x.hoehe);
    };
    // Spalten wie im Beispiel-PDF
    const soll: Record<string, number> = {
      '1': 0,
      '2': 1,
      '3': 1,
      '5': 1,
      '4': 2,
      '6': 2,
      '7': 2,
      '8': 3,
      '9': 3,
      '10': 4,
      '11': 4,
      '12': 4,
      '13': 4,
      '14': 4,
      '15': 5,
      '16': 5,
      '17': 5,
      '18': 5,
      '19': 6,
      '20': 7,
      '21': 8,
      '22': 9,
    };
    for (const [nr, s] of Object.entries(soll)) expect(spalte(nr), `Spalte ${nr}`).toBe(s);
    for (const [nr, , gewerk] of F1) expect(b[band(nr)]?.gewerk.name, `Band ${nr}`).toBe(gewerk);
    // 17 (FAZ 14) über 18 (FAZ 15)
    expect(lage.get(u.vorgang('17')?.id ?? '')?.y).toBeLessThan(
      lage.get(u.vorgang('18')?.id ?? '')?.y ?? 0,
    );
    u.s.schliessen();
  });
});

describe('Gewerk-Befehle mit Undo/Redo (E-105)', () => {
  it('anlegen, umbenennen für alle Vorgänge, Reihenfolge, löschen, zuordnen', () => {
    const u = f1Aufbauen();
    expect(() => u.befehl('gewerk.anlegen', { name: ' architektur ' })).toThrow(/gibt es schon/);
    expect(() => u.befehl('gewerk.anlegen', { name: 'Bauherr', kuerzel: 'tk' })).toThrow(
      /Kurzzeichen/,
    );
    expect(() => u.befehl('gewerk.anlegen', { name: 'Bauherr', farbe: 'rot' })).toThrow(/#rrggbb/);

    // Umbenennen ändert alle Vorgänge in einem Schritt
    const tk = u.gewerk('Termine & Kosten')?.id;
    u.befehl('gewerk.aendern', { id: tk, name: 'Termine und Kosten', kuerzel: 'T+K' });
    expect(u.daten().vorgaenge.filter((v) => v.gewerk === 'Termine und Kosten')).toHaveLength(4);
    u.s.rueckgaengig();
    expect(u.daten().vorgaenge.filter((v) => v.gewerk === 'Termine & Kosten')).toHaveLength(4);
    expect(u.gewerk('Termine & Kosten')?.kuerzel).toBe('TK');
    u.s.wiederholen();
    expect(u.gewerk('Termine und Kosten')?.kuerzel).toBe('T+K');

    // Reihenfolge
    u.befehl('gewerk.verschieben', { id: tk, richtung: 'hoch' });
    expect(
      u
        .gewerke()
        .map((g) => g.kuerzel)
        .slice(-2),
    ).toEqual(['T+K', 'NA']);

    // Neues Gewerk am Vorgang → in die Liste; bekannte Namen in Listenschreibweise
    const v1 = u.vorgang('1')?.id;
    u.befehl('vorgang.aendern', { id: v1, felder: { gewerk: 'Bauherrschaft' } });
    expect(u.gewerk('Bauherrschaft')).toMatchObject({ kuerzel: 'BA', reihenfolge: 8 });
    u.befehl('vorgang.aendern', { id: v1, felder: { gewerk: ' gesamtteam ' } });
    expect(u.vorgang('1')?.gewerk).toBe('Gesamtteam');

    // Zuordnen mehrerer Vorgänge in einem Schritt
    const bh = u.gewerk('Bauherrschaft')?.id;
    u.befehl('gewerk.zuordnen', { gewerkId: bh, vorgaenge: [u.vorgang('9')?.id, v1] });
    expect([u.vorgang('1')?.gewerk, u.vorgang('9')?.gewerk]).toEqual([
      'Bauherrschaft',
      'Bauherrschaft',
    ]);
    u.s.rueckgaengig();
    expect(u.vorgang('9')?.gewerk).toBe('Gesamtteam');

    // Löschen: Vorgänge sind danach ohne Gewerk; Rückgängig stellt beides her
    const ar = u.gewerk('Architektur')?.id;
    u.befehl('gewerk.loeschen', { id: ar });
    expect(u.gewerk('Architektur')).toBeUndefined();
    expect(['3', '6', '13'].map((n) => u.vorgang(n)?.gewerk)).toEqual(['', '', '']);
    u.s.rueckgaengig();
    expect(u.gewerk('Architektur')?.id).toBe(ar);
    expect(['3', '6', '13'].map((n) => u.vorgang(n)?.gewerk)).toEqual([
      'Architektur',
      'Architektur',
      'Architektur',
    ]);
    u.s.schliessen();
  });

  it('Anordnung je Plan, waagerechte Positionen in Gewerk-Zeilen getrennt gespeichert', () => {
    const u = f1Aufbauen();
    expect(u.daten().plan.netz_anordnung).toBe('frei');
    u.befehl('plan.aendern', { id: u.planId, netz_anordnung: 'gewerk' });
    expect(u.daten().plan.netz_anordnung).toBe('gewerk');
    expect(() => u.befehl('plan.aendern', { id: u.planId, netz_anordnung: 'quer' })).toThrow();

    const a = u.vorgang('2')?.id;
    u.befehl('netz.position', { positionen: [{ id: a, x: 99.6, y: 5 }], anordnung: 'gewerk' });
    expect(u.vorgang('2')).toMatchObject({ netz_gx: 100, netz_x: null, netz_y: null });
    u.befehl('netz.position', { positionen: [{ id: a, x: 10, y: 20 }] });
    expect(u.vorgang('2')).toMatchObject({ netz_gx: 100, netz_x: 10, netz_y: 20 });
    u.befehl('netz.zuruecksetzen', { planId: u.planId, anordnung: 'gewerk' });
    expect(u.vorgang('2')).toMatchObject({ netz_gx: null, netz_x: 10, netz_y: 20 });
    u.s.schliessen();
  });

  it('Stände kopieren die Gewerkeliste und die Anordnung', () => {
    const u = f1Aufbauen();
    u.befehl('plan.aendern', { id: u.planId, netz_anordnung: 'gewerk' });
    u.s.befehl({ plugin: 'kern', name: 'stand.speichern', daten: { name: 'Soll F.1' } });
    const standId = (u.s.abfrage('kern', 'staende', undefined) as { id: string }[])[0]?.id;
    u.befehl('gewerk.aendern', { id: u.gewerk('Tragwerk')?.id, name: 'TWP', farbe: '#000000' });
    u.befehl('plan.aendern', { id: u.planId, netz_anordnung: 'frei' });
    u.s.befehl({ plugin: 'kern', name: 'stand.laden', daten: { id: standId } });
    expect(u.gewerk('Tragwerk')?.farbe).toBe('#8a5a2b');
    expect(u.vorgang('4')?.gewerk).toBe('Tragwerk');
    expect(u.daten().plan.netz_anordnung).toBe('gewerk');
    u.s.schliessen();
  });
});

describe('Migration 8: bisherige Gewerk-Texte werden Gewerke', () => {
  it('je Name ein Eintrag mit Kurzzeichen und der bisherigen Farbe', () => {
    const pfad = tempPfad();
    const d = Projektdatei.erstellen(pfad, { projektname: 'Alt', appVersion: '0.3.0' });
    migrationenAusfuehren(d.db, 'termine', MIGRATIONEN.slice(0, 7));
    d.db.prepare("INSERT INTO t_plan (id, name) VALUES ('p', 'Plan')").run();
    const ein = d.db.prepare(
      "INSERT INTO t_vorgang (id, plan_id, sortierung, nr, name, gewerk) VALUES (?, 'p', ?, ?, 'V', ?)",
    );
    ein.run('a', 1, '1', 'Rohbau');
    ein.run('b', 2, '2', ' rohbau ');
    ein.run('c', 3, '3', 'Elektro');
    ein.run('d', 4, '4', '');
    d.schliessen();

    const s = ProjektSitzung.oeffnen(pfad, optionen);
    const g = s.abfrage('termine', 'gewerke', undefined) as GewerkZeile[];
    expect(g.map((x) => [x.name, x.kuerzel, x.farbe, x.reihenfolge])).toEqual([
      ['Rohbau', 'RO', gewerkFarbe('Rohbau'), 1],
      ['Elektro', 'EL', gewerkFarbe('Elektro'), 2],
    ]);
    const daten = s.abfrage('termine', 'plan', { planId: 'p' }) as PlanDaten;
    expect(daten.plan.netz_anordnung).toBe('frei');
    expect(daten.vorgaenge[0]?.netz_gx).toBeNull();
    s.schliessen();
  });
});
