import { ANLEITUNG, WERKZEUGE } from './werkzeuge';

/*
 * MCP über stdio (JSON-RPC 2.0, eine Nachricht je Zeile). Bewusst ohne SDK: Bautakt braucht nur
 * initialize, tools/list, tools/call und ping – das ist klein und vollständig testbar.
 */

export const PROTOKOLL_VERSIONEN = ['2025-06-18', '2025-03-26', '2024-11-05'];

/** Inhalt einer Werkzeug-Antwort (MCP content). */
export type Inhalt =
  { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };

export interface WerkzeugAntwort {
  inhalt: Inhalt[];
  fehler?: boolean;
}

/** Führt ein Werkzeug aus (im Server: Anfrage an die Brücke in Bautakt). */
export type Aufrufen = (werkzeug: string, eingabe: unknown) => Promise<WerkzeugAntwort>;

interface Anfrage {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const fehler = (id: Anfrage['id'], code: number, message: string) => ({
  jsonrpc: '2.0' as const,
  id: id ?? null,
  error: { code, message },
});

/**
 * Eine eingehende Zeile verarbeiten. Liefert die Antwort (oder null bei Benachrichtigungen).
 */
export async function verarbeiten(
  zeile: string,
  aufrufen: Aufrufen,
  version: string,
): Promise<Record<string, unknown> | null> {
  let n: Anfrage;
  try {
    n = JSON.parse(zeile) as Anfrage;
  } catch {
    return fehler(null, -32700, 'Ungültiges JSON');
  }
  if (!n || typeof n !== 'object' || typeof n.method !== 'string')
    return fehler(n?.id ?? null, -32600, 'Ungültige Anfrage');
  // Benachrichtigungen (ohne id) bekommen keine Antwort
  if (n.id === undefined) return null;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id: n.id, result });
  switch (n.method) {
    case 'initialize': {
      const gewuenscht = String(n.params?.['protocolVersion'] ?? '');
      return ok({
        protocolVersion: PROTOKOLL_VERSIONEN.includes(gewuenscht)
          ? gewuenscht
          : PROTOKOLL_VERSIONEN[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'bautakt', title: 'Bautakt', version },
        instructions: ANLEITUNG,
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({
        tools: WERKZEUGE.map((w) => ({
          name: w.name,
          description: w.description,
          inputSchema: w.inputSchema,
        })),
      });
    case 'tools/call': {
      const name = String(n.params?.['name'] ?? '');
      if (!WERKZEUGE.some((w) => w.name === name))
        return fehler(n.id, -32602, `Unbekanntes Werkzeug „${name}“`);
      try {
        const a = await aufrufen(name, n.params?.['arguments'] ?? {});
        return ok({ content: a.inhalt, isError: !!a.fehler });
      } catch (e) {
        return ok({
          content: [{ type: 'text', text: (e as Error).message }],
          isError: true,
        });
      }
    }
    default:
      return fehler(n.id, -32601, `Methode „${n.method}“ wird nicht unterstützt`);
  }
}
