import type { McpStatus } from '@bautakt/kern';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { WerkzeugAntwort } from '../mcp/protokoll';
import { BRUECKE_PFAD, VERBINDUNG_DATEI } from '../mcp/verbindung';
import { WERKZEUGE } from '../mcp/werkzeuge';

/*
 * Brücke der Claude-Anbindung (E-111): ein kleiner HTTP-Server nur auf 127.0.0.1 mit zufälligem
 * Port und Zugangsschlüssel. Der MCP-Server (eigener Prozess, von Claude gestartet) liest beides
 * aus der Verbindungsdatei im App-Datenordner. Anfragen aus Browsern (Origin-Kopf, fremder
 * Host-Kopf) werden abgewiesen.
 */

const EINSTELLUNGEN = 'einstellungen.json';
/** Name des Eintrags in der Konfiguration von Claude Desktop */
export const SERVER_NAME = 'bautakt';
const MAX_ANFRAGE = 2 * 1024 * 1024;

export interface BrueckenKonfig {
  /** App-Datenordner */
  ordner: string;
  /** Programm, das Claude startet (Bautakt.exe bzw. electron.exe) */
  programm: string;
  /** MCP-Skript (out/main/mcp.js, auch innerhalb von app.asar) */
  skript: string;
  /** claude_desktop_config.json */
  claudeKonfig: string;
  ausfuehren(werkzeug: string, eingabe: unknown): Promise<WerkzeugAntwort>;
  gemeldet(status: McpStatus): void;
}

/** Eintrag für Claude Desktop / Claude Code. */
export function serverEintrag(k: Pick<BrueckenKonfig, 'ordner' | 'programm' | 'skript'>) {
  return {
    command: k.programm,
    args: [k.skript],
    env: { ELECTRON_RUN_AS_NODE: '1', BAUTAKT_DATENORDNER: k.ordner },
  };
}

/** Konfiguration von Claude Desktop um den Bautakt-Eintrag ergänzen (Rest bleibt unverändert). */
export function konfigErgaenzen(
  vorher: string | null,
  eintrag: ReturnType<typeof serverEintrag>,
): string {
  let j: Record<string, unknown> = {};
  if (vorher !== null && vorher.trim()) {
    const p = JSON.parse(vorher) as unknown;
    if (!p || typeof p !== 'object' || Array.isArray(p))
      throw new Error('Die Konfiguration von Claude Desktop hat ein unerwartetes Format.');
    j = p as Record<string, unknown>;
  }
  const server =
    j['mcpServers'] && typeof j['mcpServers'] === 'object'
      ? (j['mcpServers'] as Record<string, unknown>)
      : {};
  return `${JSON.stringify({ ...j, mcpServers: { ...server, [SERVER_NAME]: eintrag } }, null, 2)}\n`;
}

export class McpBruecke {
  private server: http.Server | null = null;
  private token = '';
  private fehler: string | null = null;
  private letzterAufruf: McpStatus['letzterAufruf'] = null;
  /** Aufrufe nacheinander ausführen (eine Sitzung, keine überlappenden Änderungen) */
  private kette: Promise<unknown> = Promise.resolve();

  constructor(private readonly k: BrueckenKonfig) {}

  private get einstellungDatei() {
    return path.join(this.k.ordner, EINSTELLUNGEN);
  }

  private get verbindungDatei() {
    return path.join(this.k.ordner, VERBINDUNG_DATEI);
  }

  eingeschaltet(): boolean {
    try {
      const j = JSON.parse(fs.readFileSync(this.einstellungDatei, 'utf8')) as { mcp?: unknown };
      return j.mcp === true;
    } catch {
      return false;
    }
  }

  private einstellungSchreiben(an: boolean): void {
    let j: Record<string, unknown> = {};
    try {
      j = JSON.parse(fs.readFileSync(this.einstellungDatei, 'utf8')) as Record<string, unknown>;
    } catch {
      // neue Datei
    }
    fs.mkdirSync(this.k.ordner, { recursive: true });
    fs.writeFileSync(this.einstellungDatei, JSON.stringify({ ...j, mcp: an }, null, 2));
  }

  eingetragen(): boolean {
    try {
      const j = JSON.parse(fs.readFileSync(this.k.claudeKonfig, 'utf8')) as {
        mcpServers?: Record<string, { command?: string; args?: string[] }>;
      };
      const e = j.mcpServers?.[SERVER_NAME];
      return !!e && e.command === this.k.programm && e.args?.[0] === this.k.skript;
    } catch {
      return false;
    }
  }

  status(): McpStatus {
    const e = serverEintrag(this.k);
    const env = Object.entries(e.env)
      .map(([n, w]) => `-e ${n}="${w}"`)
      .join(' ');
    return {
      an: this.eingeschaltet(),
      laeuft: !!this.server?.listening,
      fehler: this.fehler,
      eingetragen: this.eingetragen(),
      konfigPfad: this.k.claudeKonfig,
      claudeCodeBefehl: `claude mcp add ${SERVER_NAME} --scope user ${env} -- "${e.command}" "${e.args[0]}"`,
      letzterAufruf: this.letzterAufruf,
    };
  }

  private melden(): void {
    this.k.gemeldet(this.status());
  }

  /** Beim App-Start: läuft, wenn eingeschaltet. */
  async beimStart(): Promise<void> {
    if (this.eingeschaltet()) await this.starten();
  }

  async setzen(an: boolean): Promise<McpStatus> {
    this.einstellungSchreiben(an);
    if (an) await this.starten();
    else await this.stoppen();
    return this.status();
  }

  async starten(): Promise<void> {
    if (this.server) return;
    this.fehler = null;
    this.token = randomBytes(32).toString('hex');
    const server = http.createServer((req, res) => void this.anfrage(req, res));
    server.on('error', (e) => {
      this.fehler = e.message;
      this.melden();
    });
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => resolve());
      });
    } catch (e) {
      this.fehler = `Die Anbindung konnte nicht starten: ${(e as Error).message}`;
      this.melden();
      return;
    }
    this.server = server;
    const port = (server.address() as AddressInfo).port;
    fs.mkdirSync(this.k.ordner, { recursive: true });
    fs.writeFileSync(
      this.verbindungDatei,
      JSON.stringify({ port, token: this.token, pid: process.pid }),
      { mode: 0o600 },
    );
    this.melden();
  }

  async stoppen(): Promise<void> {
    this.verbindungLoeschen();
    const s = this.server;
    this.server = null;
    this.token = '';
    if (s) await new Promise<void>((resolve) => s.close(() => resolve()));
    this.melden();
  }

  /** Beim Beenden der App: Verbindungsdatei entfernen (synchron). */
  verbindungLoeschen(): void {
    try {
      const v = JSON.parse(fs.readFileSync(this.verbindungDatei, 'utf8')) as { pid?: number };
      // nur die eigene Datei löschen (zweite Instanz o. Ä.)
      if (v.pid === process.pid) fs.rmSync(this.verbindungDatei, { force: true });
    } catch {
      // keine Datei
    }
  }

  /** In die Konfiguration von Claude Desktop eintragen (mit Sicherungskopie). */
  eintragen(): string {
    const datei = this.k.claudeKonfig;
    const vorher = fs.existsSync(datei) ? fs.readFileSync(datei, 'utf8') : null;
    const neu = konfigErgaenzen(vorher, serverEintrag(this.k));
    fs.mkdirSync(path.dirname(datei), { recursive: true });
    if (vorher !== null) fs.writeFileSync(`${datei}.bautakt-sicherung`, vorher);
    fs.writeFileSync(datei, neu);
    this.melden();
    return datei;
  }

  private async anfrage(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const ende = (code: number, daten?: WerkzeugAntwort) => {
      res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
      res.end(daten ? JSON.stringify(daten) : '{}');
    };
    const port = (this.server?.address() as AddressInfo | null)?.port;
    // nur der MCP-Server: kein Browser (Origin), richtiger Host (gegen DNS-Rebinding), Schlüssel
    if (req.method !== 'POST' || req.url !== BRUECKE_PFAD) return ende(404);
    if (req.headers.origin !== undefined || req.headers.host !== `127.0.0.1:${port}`)
      return ende(403);
    const erwartet = Buffer.from(`Bearer ${this.token}`);
    const erhalten = Buffer.from(req.headers.authorization ?? '');
    if (!this.token || erhalten.length !== erwartet.length || !timingSafeEqual(erhalten, erwartet))
      return ende(401);

    const teile: Buffer[] = [];
    let groesse = 0;
    for await (const t of req) {
      groesse += (t as Buffer).length;
      if (groesse > MAX_ANFRAGE) return ende(413);
      teile.push(t as Buffer);
    }
    let a: { werkzeug?: unknown; eingabe?: unknown };
    try {
      a = JSON.parse(Buffer.concat(teile).toString('utf8')) as typeof a;
    } catch {
      return ende(400);
    }
    const werkzeug = typeof a.werkzeug === 'string' ? a.werkzeug : '';
    if (!WERKZEUGE.some((w) => w.name === werkzeug)) return ende(400);

    const lauf = this.kette.then(() => this.k.ausfuehren(werkzeug, a.eingabe ?? {}));
    this.kette = lauf.catch(() => undefined);
    let antwort: WerkzeugAntwort;
    try {
      antwort = await lauf;
    } catch (e) {
      antwort = { inhalt: [{ type: 'text', text: (e as Error).message }], fehler: true };
    }
    this.letzterAufruf = { zeit: new Date().toISOString(), werkzeug };
    this.melden();
    ende(200, antwort);
  }
}
