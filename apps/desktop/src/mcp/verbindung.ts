import path from 'node:path';

/*
 * Verbindung MCP-Server ↔ laufende App (E-111): Die App schreibt Port und Zugangsschlüssel in
 * eine Datei im App-Datenordner (nur für den angemeldeten Windows-Nutzer lesbar); der
 * MCP-Server liest sie bei jedem Aufruf neu, damit ein Neustart der App ohne Neustart von
 * Claude funktioniert.
 */

export const VERBINDUNG_DATEI = 'mcp-verbindung.json';

/** Pfad, unter dem die Brücke Werkzeugaufrufe annimmt. */
export const BRUECKE_PFAD = '/werkzeug';

export interface Verbindung {
  port: number;
  token: string;
  pid: number;
}

/** App-Datenordner wie in Electron (`%APPDATA%\Bautakt`), überschreibbar für Tests. */
export function datenordner(env: NodeJS.ProcessEnv = process.env): string {
  if (env['BAUTAKT_DATENORDNER']) return env['BAUTAKT_DATENORDNER'];
  return path.join(
    env['APPDATA'] ?? path.join(env['USERPROFILE'] ?? '.', 'AppData', 'Roaming'),
    'Bautakt',
  );
}

export function verbindungLesen(text: string): Verbindung | null {
  try {
    const v = JSON.parse(text) as Partial<Verbindung>;
    if (
      typeof v.port === 'number' &&
      v.port > 0 &&
      v.port < 65536 &&
      typeof v.token === 'string' &&
      /^[0-9a-f]{64}$/.test(v.token)
    )
      return { port: v.port, token: v.token, pid: typeof v.pid === 'number' ? v.pid : 0 };
  } catch {
    // ungültige Datei → keine Verbindung
  }
  return null;
}
