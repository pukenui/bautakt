import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import { verarbeiten, type WerkzeugAntwort } from './protokoll';
import { BRUECKE_PFAD, datenordner, VERBINDUNG_DATEI, verbindungLesen } from './verbindung';

/*
 * MCP-Server von Bautakt (E-109): wird von Claude Desktop bzw. Claude Code gestartet
 * (Bautakt.exe mit ELECTRON_RUN_AS_NODE=1 und diesem Skript) und spricht MCP über stdio.
 * Jeder Werkzeugaufruf geht an die Brücke der laufenden App (127.0.0.1, Zugangsschlüssel).
 * stdout gehört allein dem Protokoll; Meldungen gehen nach stderr.
 */

declare const __APP_VERSION__: string;
const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

const NICHT_ERREICHBAR =
  'Bautakt ist nicht erreichbar. Bitte Bautakt starten, ein Projekt öffnen und unter „Extras → Claude-Anbindung (MCP)“ die Anbindung einschalten.';

function anBautakt(werkzeug: string, eingabe: unknown): Promise<WerkzeugAntwort> {
  const datei = path.join(datenordner(), VERBINDUNG_DATEI);
  let text: string;
  try {
    text = fs.readFileSync(datei, 'utf8');
  } catch {
    return Promise.resolve({ inhalt: [{ type: 'text', text: NICHT_ERREICHBAR }], fehler: true });
  }
  const v = verbindungLesen(text);
  if (!v)
    return Promise.resolve({ inhalt: [{ type: 'text', text: NICHT_ERREICHBAR }], fehler: true });
  const body = JSON.stringify({ werkzeug, eingabe });
  return new Promise((resolve) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: v.port,
        path: BRUECKE_PFAD,
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          authorization: `Bearer ${v.token}`,
        },
        // Export und IFC-Einlesen können dauern
        timeout: 300_000,
      },
      (res) => {
        const teile: Buffer[] = [];
        res.on('data', (d: Buffer) => teile.push(d));
        res.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(teile).toString('utf8')) as WerkzeugAntwort);
          } catch {
            resolve({
              inhalt: [
                { type: 'text', text: `Unerwartete Antwort von Bautakt (${res.statusCode}).` },
              ],
              fehler: true,
            });
          }
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('Zeitüberschreitung')));
    req.on('error', () =>
      resolve({ inhalt: [{ type: 'text', text: NICHT_ERREICHBAR }], fehler: true }),
    );
    req.end(body);
  });
}

const zeilen = readline.createInterface({ input: process.stdin });
let offen = 0;
let eingabeZu = false;
zeilen.on('line', (zeile) => {
  if (!zeile.trim()) return;
  offen++;
  void verarbeiten(zeile, anBautakt, VERSION)
    .then((antwort) => {
      if (antwort) process.stdout.write(`${JSON.stringify(antwort)}\n`);
    })
    .catch((e: unknown) => process.stderr.write(`bautakt-mcp: ${String(e)}\n`))
    .finally(() => {
      offen--;
      if (eingabeZu && offen === 0) process.exit(0);
    });
});
zeilen.on('close', () => {
  eingabeZu = true;
  if (offen === 0) process.exit(0);
});
