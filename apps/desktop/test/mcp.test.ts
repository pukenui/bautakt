import { ProjektSitzung, type McpStatus, type SteuerAuftrag } from '@bautakt/kern';
import { bimPlugin } from '@bautakt/plugin-bim/main';
import { kostenPlugin } from '@bautakt/plugin-kosten/main';
import { terminePlugin } from '@bautakt/plugin-termine/main';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { konfigErgaenzen, McpBruecke, serverEintrag } from '../src/main/mcp';
import {
  freierPfad,
  GRUND,
  mcpWerkzeugAusfuehren,
  type McpUmgebung,
} from '../src/main/mcpWerkzeuge';
import { verarbeiten, type WerkzeugAntwort } from '../src/mcp/protokoll';
import { datenordner, VERBINDUNG_DATEI, verbindungLesen } from '../src/mcp/verbindung';
import { WERKZEUGE } from '../src/mcp/werkzeuge';

const ordner: string[] = [];
const tempOrdner = () => {
  const o = fs.mkdtempSync(path.join(os.tmpdir(), 'bautakt-mcp-'));
  ordner.push(o);
  return o;
};
const sitzungen: ProjektSitzung[] = [];
afterEach(() => {
  sitzungen.splice(0).forEach((s) => s.schliessen());
  ordner.splice(0).forEach((o) => fs.rmSync(o, { recursive: true, force: true }));
});

const IFC = (n: string) => path.join(import.meta.dirname, '../../../plugins/bim/test/modelle', n);
const textVon = (a: WerkzeugAntwort) => (a.inhalt[0]?.type === 'text' ? a.inhalt[0].text : '');

describe('MCP-Protokoll (E-109)', () => {
  const aufrufe: [string, unknown][] = [];
  const aufrufen = (w: string, e: unknown): Promise<WerkzeugAntwort> => {
    aufrufe.push([w, e]);
    return Promise.resolve({ inhalt: [{ type: 'text', text: `ok ${w}` }] });
  };
  const rpc = async (o: unknown) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON-RPC-Antworten frei lesen
    (await verarbeiten(JSON.stringify(o), aufrufen, '9.9.9')) as Record<string, any> | null;

  it('initialize, tools/list, tools/call, Benachrichtigungen und Fehler', async () => {
    const init = await rpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't' } },
    });
    expect(init?.result.protocolVersion).toBe('2025-06-18');
    expect(init?.result.serverInfo).toMatchObject({ name: 'bautakt', version: '9.9.9' });
    expect(init?.result.capabilities.tools).toBeDefined();
    expect(init?.result.instructions).toContain('befehl_ausfuehren');
    // unbekannte Version → neueste unterstützte
    const alt = await rpc({
      jsonrpc: '2.0',
      id: 2,
      method: 'initialize',
      params: { protocolVersion: '1999-01-01' },
    });
    expect(alt?.result.protocolVersion).toBe('2025-06-18');
    expect(await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull();

    const liste = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
    const namen = (liste?.result.tools as { name: string; inputSchema: { type: string } }[]).map(
      (t) => t.name,
    );
    expect(namen).toEqual([
      'projekt_ueberblick',
      'plan_lesen',
      'kosten_lesen',
      'sollist_lesen',
      'modell_lesen',
      'befehle_beschreiben',
      'befehl_ausfuehren',
      'rueckgaengig',
      'bildschirmfoto',
      'ansicht_zeigen',
      'exportieren',
      'ifc_einlesen',
    ]);
    expect(WERKZEUGE.every((w) => w.inputSchema['type'] === 'object')).toBe(true);

    const r = await rpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'plan_lesen', arguments: { plan_id: 'x' } },
    });
    expect(r?.result).toEqual({
      content: [{ type: 'text', text: 'ok plan_lesen' }],
      isError: false,
    });
    expect(aufrufe).toEqual([['plan_lesen', { plan_id: 'x' }]]);
    expect(
      (await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'rm_rf' } }))?.error
        .code,
    ).toBe(-32602);
    expect((await rpc({ jsonrpc: '2.0', id: 6, method: 'resources/list' }))?.error.code).toBe(
      -32601,
    );
    expect((await verarbeiten('{kaputt', aufrufen, '1'))?.['error']).toMatchObject({
      code: -32700,
    });
    expect(await rpc({ jsonrpc: '2.0', id: 7, method: 'ping' })).toEqual({
      jsonrpc: '2.0',
      id: 7,
      result: {},
    });
  });

  it('Verbindungsdatei und Datenordner', () => {
    expect(verbindungLesen(JSON.stringify({ port: 5000, token: 'a'.repeat(64), pid: 1 }))).toEqual({
      port: 5000,
      token: 'a'.repeat(64),
      pid: 1,
    });
    expect(verbindungLesen(JSON.stringify({ port: 5000, token: 'kurz' }))).toBeNull();
    expect(verbindungLesen('nichts')).toBeNull();
    expect(datenordner({ APPDATA: 'C:\\U\\AppData\\Roaming' })).toBe(
      path.join('C:\\U\\AppData\\Roaming', 'Bautakt'),
    );
    expect(datenordner({ BAUTAKT_DATENORDNER: 'X:\\t' })).toBe('X:\\t');
  });
});

describe('MCP-Werkzeuge im Projekt (E-110, E-112)', () => {
  const projekt = () => {
    const o = tempOrdner();
    const s = ProjektSitzung.neu(path.join(o, 'p.bautakt'), 'MCP-Test', {
      appVersion: '0.0.1',
      autosaveMs: 0,
      plugins: [terminePlugin, kostenPlugin, bimPlugin],
    });
    sitzungen.push(s);
    const gesteuert: SteuerAuftrag[] = [];
    const exporte: {
      ansicht: string;
      format: string;
      parameter: Record<string, unknown>;
      ziel: string;
    }[] = [];
    const u: McpUmgebung = {
      sitzung: () => s,
      bildschirmfoto: () => Promise.resolve('iVBORw0KGgo='),
      steuern: (a) => gesteuert.push(a),
      exportieren: (a, ziel) => {
        exporte.push({ ansicht: a.ansicht, format: a.format, parameter: a.parameter, ziel });
        fs.writeFileSync(ziel, 'x');
        return Promise.resolve(ziel);
      },
    };
    const w = (name: string, eingabe: unknown = {}) => mcpWerkzeugAusfuehren(name, eingabe, u);
    return { o, s, u, w, gesteuert, exporte };
  };

  it('ohne Projekt: klare Meldung; Bildschirmfoto geht trotzdem', async () => {
    const u: McpUmgebung = {
      sitzung: () => null,
      bildschirmfoto: () => Promise.resolve('AAAA'),
      steuern: () => undefined,
      exportieren: () => Promise.reject(new Error('nein')),
    };
    const a = await mcpWerkzeugAusfuehren('projekt_ueberblick', {}, u);
    expect(a.fehler).toBe(true);
    expect(textVon(a)).toContain('kein Projekt geöffnet');
    expect((await mcpWerkzeugAusfuehren('bildschirmfoto', {}, u)).inhalt[0]).toEqual({
      type: 'image',
      data: 'AAAA',
      mimeType: 'image/png',
    });
  });

  it('lesen, Befehl direkt ausführen (KI-Entwurf, Protokoll), rückgängig, Ansicht, Export', async () => {
    const { o, s, w, gesteuert, exporte } = projekt();
    const plan = JSON.parse(
      textVon(
        await w('befehl_ausfuehren', {
          plugin: 'termine',
          befehl: 'plan.anlegen',
          daten: { name: 'Bau', projektstart: '2027-03-01' },
        }),
      ),
    ) as { eingefuegt: { tabelle: string; id: string }[] };
    const planId = plan.eingefuegt.find((x) => x.tabelle === 't_plan')?.id ?? '';
    expect(planId).not.toBe('');
    const v = JSON.parse(
      textVon(
        await w('befehl_ausfuehren', {
          plugin: 'termine',
          befehl: 'vorgang.anlegen',
          daten: { planId, name: 'Rohbau', dauer: 10 },
        }),
      ),
    ) as { eingefuegt: { tabelle: string; id: string }[] };
    const vorgangId = v.eingefuegt.find((x) => x.tabelle === 't_vorgang')?.id ?? '';
    const k = JSON.parse(
      textVon(
        await w('befehl_ausfuehren', {
          plugin: 'termine',
          befehl: 'vorgang.aendern',
          daten: { id: vorgangId, felder: { quelle_annahme: 'Erfahrungswert' } },
        }),
      ),
    ) as { als_ki_entwurf_gekennzeichnet?: string[] };
    expect(k.als_ki_entwurf_gekennzeichnet).toEqual(['quelle_annahme']);

    const ueberblick = textVon(await w('projekt_ueberblick'));
    expect(ueberblick).toContain('MCP-Test');
    expect(ueberblick).toContain('Bau');
    const gelesen = textVon(await w('plan_lesen', { plan_id: planId }));
    expect(gelesen).toContain('Rohbau');
    expect(gelesen).toContain('[KI-Entwurf] Erfahrungswert');
    expect(textVon(await w('befehle_beschreiben', { plugin: 'termine' }))).toContain(
      'vorgang.anlegen',
    );

    // Bereiche und Eingaben werden geprüft
    const verboten = await w('befehl_ausfuehren', {
      plugin: 'kern',
      befehl: 'stand.loeschen',
      daten: {},
    });
    expect(verboten.fehler).toBe(true);
    expect(textVon(verboten)).toContain('Ungültige Eingabe');
    const falsch = await w('befehl_ausfuehren', {
      plugin: 'termine',
      befehl: 'vorgang.anlegen',
      daten: { planId, dauer: -3 },
    });
    expect(falsch.fehler).toBe(true);

    // rückgängig: Kennzeichnung weg
    expect(textVon(await w('rueckgaengig'))).toContain('rückgängig');
    expect(textVon(await w('plan_lesen', { plan_id: planId }))).not.toContain('KI-Entwurf');

    // Ansicht zeigen
    expect(
      textVon(
        await w('ansicht_zeigen', { ansicht: 'netzplan', plan_id: planId, vorgang_id: vorgangId }),
      ),
    ).toContain('angezeigt');
    expect(gesteuert).toEqual([{ ansicht: 'termine.netz', planId, vorgangId }]);
    expect((await w('ansicht_zeigen', { ansicht: 'irgendwas' })).fehler).toBe(true);

    // Export: Ziel ohne Überschreiben, Plan nötig, Format geprüft
    const ex = tempOrdner();
    expect(
      textVon(await w('exportieren', { art: 'balkenplan', ordner: ex, plan_id: planId })),
    ).toContain(path.join(ex, 'MCP-Test – Bau – Balkenplan.pdf'));
    expect(
      textVon(await w('exportieren', { art: 'balkenplan', ordner: ex, plan_id: planId })),
    ).toContain('Balkenplan (2).pdf');
    expect(exporte[0]).toMatchObject({
      ansicht: 'termine.balkenplan',
      format: 'pdf',
      parameter: { planId },
    });
    expect(textVon(await w('exportieren', { art: 'kosten_excel', ordner: ex }))).toContain(
      'MCP-Test – Kosten.xlsx',
    );
    expect((await w('exportieren', { art: 'netzplan', ordner: ex })).fehler).toBe(true);
    expect(
      (await w('exportieren', { art: 'balkenplan', format: 'xlsx', ordner: ex, plan_id: planId }))
        .fehler,
    ).toBe(true);
    expect(
      (
        await w('exportieren', {
          art: 'balkenplan',
          ordner: path.join(ex, 'fehlt'),
          plan_id: planId,
        })
      ).fehler,
    ).toBe(true);
    expect(freierPfad(ex, 'neu', 'pdf')).toBe(path.join(ex, 'neu.pdf'));

    // Änderungsprotokoll mit Grund „Claude (MCP)“
    s.speichern();
    const db = new Database(path.join(o, 'p.bautakt'), { readonly: true });
    const gruende = db.prepare('SELECT DISTINCT grund FROM aenderungsprotokoll').pluck().all();
    db.close();
    expect(gruende).toContain(GRUND);
  });

  it('IFC einlesen und neu einlesen (direkt, mit Änderungsbericht)', async () => {
    const { w } = projekt();
    const neu = JSON.parse(
      textVon(await w('ifc_einlesen', { pfad: IFC('freecad-halle.ifc') })),
    ) as { eingefuegt: string[] };
    expect(neu.eingefuegt).toHaveLength(1);
    const modellId = neu.eingefuegt[0];
    expect(textVon(await w('modell_lesen'))).toContain('"anzahl":8');
    const ersetzt = JSON.parse(
      textVon(
        await w('ifc_einlesen', { pfad: IFC('freecad-halle-tragwerk.ifc'), modell_id: modellId }),
      ),
    ) as { aenderungen: { entfernt: unknown[] } };
    expect(ersetzt.aenderungen.entfernt.length).toBeGreaterThan(0);
    expect((await w('ifc_einlesen', { pfad: 'relativ.ifc' })).fehler).toBe(true);
    expect((await w('ifc_einlesen', { pfad: IFC('gibtsnicht.ifc') })).fehler).toBe(true);
  });
});

describe('Brücke (E-111)', () => {
  const anfrage = (
    port: number,
    opt: { token?: string; host?: string; origin?: string; pfad?: string; body?: string },
  ) =>
    new Promise<{ status: number; daten: string }>((resolve, reject) => {
      const body = opt.body ?? JSON.stringify({ werkzeug: 'projekt_ueberblick', eingabe: {} });
      const req = http.request(
        {
          host: '127.0.0.1',
          port,
          path: opt.pfad ?? '/werkzeug',
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            host: opt.host ?? `127.0.0.1:${port}`,
            ...(opt.token ? { authorization: `Bearer ${opt.token}` } : {}),
            ...(opt.origin ? { origin: opt.origin } : {}),
          },
        },
        (res) => {
          let d = '';
          res.on('data', (x: Buffer) => (d += x.toString()));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, daten: d }));
        },
      );
      req.on('error', reject);
      req.end(body);
    });

  it('Schalter, Verbindungsdatei, Zugangsschlüssel, Browser abgewiesen', async () => {
    const o = tempOrdner();
    const gemeldet: McpStatus[] = [];
    const b = new McpBruecke({
      ordner: o,
      programm: 'C:\\Bautakt\\Bautakt.exe',
      skript: 'C:\\Bautakt\\resources\\app.asar\\out\\main\\mcp.js',
      claudeKonfig: path.join(o, 'Claude', 'claude_desktop_config.json'),
      ausfuehren: (w) => Promise.resolve({ inhalt: [{ type: 'text', text: `ausgeführt ${w}` }] }),
      gemeldet: (s) => gemeldet.push(s),
    });
    expect(b.status()).toMatchObject({ an: false, laeuft: false, eingetragen: false });
    await b.beimStart();
    expect(b.status().laeuft).toBe(false);

    await b.setzen(true);
    const v = verbindungLesen(fs.readFileSync(path.join(o, VERBINDUNG_DATEI), 'utf8'));
    expect(v).not.toBeNull();
    const port = v?.port ?? 0;
    const token = v?.token ?? '';
    const ok = await anfrage(port, { token });
    expect(ok.status).toBe(200);
    expect(JSON.parse(ok.daten)).toEqual({
      inhalt: [{ type: 'text', text: 'ausgeführt projekt_ueberblick' }],
    });
    expect(b.status().letzterAufruf?.werkzeug).toBe('projekt_ueberblick');
    expect((await anfrage(port, {})).status).toBe(401);
    expect((await anfrage(port, { token: 'f'.repeat(64) })).status).toBe(401);
    expect((await anfrage(port, { token, origin: 'https://boese.example' })).status).toBe(403);
    expect((await anfrage(port, { token, host: `boese.example:${port}` })).status).toBe(403);
    expect((await anfrage(port, { token, pfad: '/anderes' })).status).toBe(404);
    expect(
      (await anfrage(port, { token, body: JSON.stringify({ werkzeug: 'shell' }) })).status,
    ).toBe(400);
    expect(gemeldet.at(-1)?.laeuft).toBe(true);

    // Einstellung bleibt: neuer Start schaltet wieder ein
    await b.stoppen();
    expect(fs.existsSync(path.join(o, VERBINDUNG_DATEI))).toBe(false);
    await b.beimStart();
    expect(b.status().laeuft).toBe(true);
    await b.setzen(false);
    expect(b.status()).toMatchObject({ an: false, laeuft: false });
    expect(fs.existsSync(path.join(o, VERBINDUNG_DATEI))).toBe(false);
  });

  it('Eintragen in Claude Desktop: vorhandene Einträge bleiben, Sicherungskopie', () => {
    const o = tempOrdner();
    const konfig = path.join(o, 'Claude', 'claude_desktop_config.json');
    fs.mkdirSync(path.dirname(konfig));
    const vorher = JSON.stringify({
      mcpServers: { freecad: { command: 'uvx', args: ['freecad-mcp'] } },
      preferences: { x: 1 },
    });
    fs.writeFileSync(konfig, vorher);
    const k = {
      ordner: o,
      programm: 'C:\\B\\Bautakt.exe',
      skript: 'C:\\B\\mcp.js',
      claudeKonfig: konfig,
    };
    const b = new McpBruecke({
      ...k,
      ausfuehren: () => Promise.reject(new Error('-')),
      gemeldet: () => undefined,
    });
    expect(b.eintragen()).toBe(konfig);
    const j = JSON.parse(fs.readFileSync(konfig, 'utf8')) as {
      mcpServers: Record<string, unknown>;
      preferences: unknown;
    };
    expect(j.preferences).toEqual({ x: 1 });
    expect(j.mcpServers['freecad']).toEqual({ command: 'uvx', args: ['freecad-mcp'] });
    expect(j.mcpServers['bautakt']).toEqual({
      command: 'C:\\B\\Bautakt.exe',
      args: ['C:\\B\\mcp.js'],
      env: { ELECTRON_RUN_AS_NODE: '1', BAUTAKT_DATENORDNER: o },
    });
    expect(fs.readFileSync(`${konfig}.bautakt-sicherung`, 'utf8')).toBe(vorher);
    expect(b.status().eingetragen).toBe(true);
    expect(b.status().claudeCodeBefehl).toContain('claude mcp add bautakt');
    // leere bzw. fehlende Datei; kaputte Datei wird nicht überschrieben
    expect(JSON.parse(konfigErgaenzen(null, serverEintrag(k)))).toHaveProperty(
      'mcpServers.bautakt',
    );
    expect(() => konfigErgaenzen('[1]', serverEintrag(k))).toThrow();
    expect(() => konfigErgaenzen('{kaputt', serverEintrag(k))).toThrow();
  });
});
