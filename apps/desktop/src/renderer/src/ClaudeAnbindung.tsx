import type { BautaktApi, McpStatus } from '@bautakt/kern/vertrag';
import { Dialog, zeitAnzeigen } from '@bautakt/ui';
import { useState } from 'react';

/**
 * Claude-Anbindung über MCP (E-109–E-111): Schalter, Eintragen in Claude Desktop, Befehl für
 * Claude Code. Claude arbeitet dann mit dem hier geöffneten Projekt – Änderungen sofort, mit
 * Rückgängig und Eintrag im Änderungsprotokoll.
 */
export function ClaudeAnbindung(props: {
  api: BautaktApi;
  status: McpStatus | null;
  onSchliessen: () => void;
}) {
  const s = props.status;
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean } | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  const schalten = async (an: boolean) => {
    setLaeuft(true);
    const a = await props.api.mcp.setzen(an);
    setLaeuft(false);
    setMeldung(a.ok ? null : { text: a.fehler, fehler: true });
  };
  const eintragen = async () => {
    const a = await props.api.mcp.eintragen();
    setMeldung(
      a.ok
        ? {
            text: `Eingetragen in ${a.wert}. Claude Desktop bitte einmal ganz beenden (auch im Infobereich) und neu starten.`,
            fehler: false,
          }
        : { text: a.fehler, fehler: true },
    );
  };
  const kopieren = async () => {
    if (!s) return;
    try {
      await navigator.clipboard.writeText(s.claudeCodeBefehl);
      setMeldung({ text: 'Befehl kopiert.', fehler: false });
    } catch {
      setMeldung({ text: 'Kopieren nicht möglich – bitte den Befehl markieren.', fehler: true });
    }
  };

  return (
    <Dialog
      titel="Claude-Anbindung (MCP)"
      onSchliessen={props.onSchliessen}
      breite={720}
      fuss={
        <button className="primaer" onClick={props.onSchliessen}>
          Schließen
        </button>
      }
    >
      <div className="mcp">
        <p className="dialog-erklaerung">
          Wie bei FreeCAD kann Claude (in Claude Desktop oder Claude Code) direkt mit Bautakt
          arbeiten: Projekt lesen, Vorgänge und Kosten ändern, Ansichten zeigen, Bildschirmfotos und
          Exporte erstellen, IFC-Dateien einlesen. Claude arbeitet mit dem Projekt, das hier
          geöffnet ist. Änderungen wirken sofort, lassen sich rückgängig machen und stehen im
          Änderungsprotokoll („Claude (MCP)“). Bautakt braucht dafür keinen API-Schlüssel.
        </p>
        <label className="mcp-schalter">
          <input
            type="checkbox"
            checked={!!s?.an}
            disabled={!s || laeuft}
            onChange={(e) => void schalten(e.target.checked)}
          />
          <strong>Claude-Anbindung einschalten</strong>
          <span className={`mcp-punkt ${s?.laeuft ? 'an' : ''}`} aria-hidden="true" />
          <span className="leise">{s?.laeuft ? 'bereit' : 'aus'}</span>
        </label>
        {s?.fehler && <p className="fehler">{s.fehler}</p>}
        <p className="leise">
          Nur Programme auf diesem Rechner erreichen Bautakt (127.0.0.1, mit Zugangsschlüssel, der
          bei jedem Start neu entsteht).
        </p>

        <h3>Claude Desktop</h3>
        <p>
          {s?.eingetragen ? (
            <span>✓ Bautakt ist in Claude Desktop eingetragen.</span>
          ) : (
            <span>Noch nicht eingetragen.</span>
          )}{' '}
          <button onClick={() => void eintragen()} disabled={!s}>
            {s?.eingetragen ? 'Erneut eintragen' : 'In Claude Desktop eintragen'}
          </button>
        </p>
        <p className="leise">
          Ergänzt {s?.konfigPfad ?? 'die Konfiguration'} (andere Einträge wie FreeCAD bleiben,
          Sicherungskopie daneben). Danach Claude Desktop neu starten.
        </p>

        <h3>Claude Code (Kommandozeile)</h3>
        <pre className="mcp-befehl">{s?.claudeCodeBefehl ?? ''}</pre>
        <button onClick={() => void kopieren()} disabled={!s}>
          Befehl kopieren
        </button>

        {s?.letzterAufruf && (
          <p className="leise">
            Zuletzt: {s.letzterAufruf.werkzeug} um {zeitAnzeigen(s.letzterAufruf.zeit)}
          </p>
        )}
        {meldung && (
          <p className={meldung.fehler ? 'fehler' : 'erfolg'} role="status">
            {meldung.text}
          </p>
        )}
      </div>
    </Dialog>
  );
}
