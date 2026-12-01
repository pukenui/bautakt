import { Dialog } from '@bautakt/ui';
import { useState } from 'react';
import {
  gewerkSchluessel,
  gewerkeSortiert,
  naechsteFarbe,
  type GewerkZeile,
} from '../gemeinsam/gewerke.js';
import type { PlanDaten } from '../gemeinsam/typen.js';

type Befehl = (name: string, daten: unknown) => Promise<string[] | null>;

/**
 * Gewerke des Projekts pflegen (E-105): Name, Kurzzeichen, Farbe, Reihenfolge (= Reihenfolge der
 * Zeilen im Netzplan) und Vorgänge zuordnen. Alle Änderungen sind Befehle mit Rückgängig.
 */
export function GewerkeDialog(props: {
  daten: PlanDaten;
  nurLesen: boolean;
  befehl: Befehl;
  fehler: string | null;
  onSchliessen: () => void;
}) {
  const { daten, befehl } = props;
  const nur = props.nurLesen;
  const gewerke = gewerkeSortiert(daten.gewerke);
  const [neu, setNeu] = useState({ name: '', kuerzel: '', farbe: '' });
  const [zuordnen, setZuordnen] = useState<{ gewerkId: string; vorgaenge: string[] }>({
    gewerkId: '',
    vorgaenge: [],
  });
  const vorgaenge = daten.vorgaenge.filter((v) => v.typ !== 'sammel');
  const anzahl = (g: GewerkZeile) =>
    vorgaenge.filter((v) => gewerkSchluessel(v.gewerk) === gewerkSchluessel(g.name)).length;
  const farbeNeu = neu.farbe || naechsteFarbe(gewerke.map((g) => g.farbe));

  const anlegen = async () => {
    if (!neu.name.trim()) return;
    const d: Record<string, string> = { name: neu.name, farbe: farbeNeu };
    if (neu.kuerzel.trim()) d['kuerzel'] = neu.kuerzel;
    if (await befehl('gewerk.anlegen', d)) setNeu({ name: '', kuerzel: '', farbe: '' });
  };
  const aendern = (g: GewerkZeile, feld: 'name' | 'kuerzel' | 'farbe', wert: string) => {
    if (wert.trim() === g[feld]) return;
    void befehl('gewerk.aendern', { id: g.id, [feld]: wert });
  };

  return (
    <Dialog
      titel="Gewerke (für alle Pläne des Projekts)"
      onSchliessen={props.onSchliessen}
      breite={720}
      fuss={
        <>
          {props.fehler && <span className="fehler">{props.fehler}</span>}
          <button onClick={props.onSchliessen}>Schließen</button>
        </>
      }
    >
      {!nur && (
        <div className="formular">
          <label className="feld breit">
            <span className="feld-label">Neues Gewerk</span>
            <input
              value={neu.name}
              placeholder="z. B. Architektur, Tragwerk, TGA Heizen/Kühlen"
              onChange={(e) => setNeu({ ...neu, name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && void anlegen()}
            />
          </label>
          <label className="feld">
            <span className="feld-label">Kurzzeichen</span>
            <input
              value={neu.kuerzel}
              size={6}
              placeholder="automatisch"
              onChange={(e) => setNeu({ ...neu, kuerzel: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && void anlegen()}
            />
          </label>
          <label className="feld">
            <span className="feld-label">Farbe</span>
            <input
              type="color"
              value={farbeNeu}
              onChange={(e) => setNeu({ ...neu, farbe: e.target.value })}
            />
          </label>
          <span className="feld">
            <span className="feld-label">&nbsp;</span>
            <button className="primaer" disabled={!neu.name.trim()} onClick={() => void anlegen()}>
              Hinzufügen
            </button>
          </span>
        </div>
      )}

      {gewerke.length === 0 ? (
        <p className="leise">
          Noch keine Gewerke. Legen Sie sie hier an oder tragen Sie am Vorgang ein Gewerk ein – neue
          Namen kommen automatisch in diese Liste. Die Reihenfolge bestimmt die Zeilen im Netzplan
          („Anordnung: Zeilen nach Gewerk“).
        </p>
      ) : (
        <table className="tabelle gewerke-tabelle">
          <thead>
            <tr>
              <th>Farbe</th>
              <th>Kurzz.</th>
              <th>Gewerk</th>
              <th>in diesem Plan</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {gewerke.map((g) => (
              <tr key={g.id}>
                <td>
                  <input
                    type="color"
                    key={`f-${g.farbe}`}
                    defaultValue={g.farbe}
                    disabled={nur}
                    aria-label={`Farbe ${g.name}`}
                    title="Farbe wählen; übernommen wird beim Verlassen des Feldes"
                    onBlur={(e) => aendern(g, 'farbe', e.target.value)}
                  />
                </td>
                <td>
                  <input
                    key={`k-${g.kuerzel}`}
                    defaultValue={g.kuerzel}
                    size={5}
                    disabled={nur}
                    aria-label={`Kurzzeichen ${g.name}`}
                    onBlur={(e) => aendern(g, 'kuerzel', e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  />
                </td>
                <td>
                  <input
                    key={`n-${g.name}`}
                    defaultValue={g.name}
                    disabled={nur}
                    aria-label="Name des Gewerks"
                    title="Umbenennen ändert das Gewerk an allen Vorgängen aller Pläne"
                    onBlur={(e) => e.target.value.trim() && aendern(g, 'name', e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  />
                </td>
                <td className="leise">{anzahl(g) || ''}</td>
                <td className="aktionen">
                  {!nur && (
                    <>
                      <button
                        aria-label="Nach oben"
                        onClick={() =>
                          void befehl('gewerk.verschieben', { id: g.id, richtung: 'hoch' })
                        }
                      >
                        ↑
                      </button>
                      <button
                        aria-label="Nach unten"
                        onClick={() =>
                          void befehl('gewerk.verschieben', { id: g.id, richtung: 'runter' })
                        }
                      >
                        ↓
                      </button>
                      <button
                        aria-label={`${g.name} löschen`}
                        title="Löschen – die Vorgänge dieses Gewerks sind danach ohne Gewerk"
                        onClick={() => void befehl('gewerk.loeschen', { id: g.id })}
                      >
                        ✕
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {!nur && gewerke.length > 0 && vorgaenge.length > 0 && (
        <fieldset className="gewerke-zuordnen">
          <legend>Vorgänge zuordnen</legend>
          <div className="formular">
            <label className="feld">
              <span className="feld-label">Gewerk</span>
              <select
                value={zuordnen.gewerkId}
                onChange={(e) => setZuordnen({ ...zuordnen, gewerkId: e.target.value })}
              >
                <option value="">– ohne Gewerk –</option>
                {gewerke.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.kuerzel ? `${g.kuerzel} – ` : ''}
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <span className="feld">
              <span className="feld-label">&nbsp;</span>
              <button
                className="primaer"
                disabled={zuordnen.vorgaenge.length === 0}
                onClick={async () => {
                  if (
                    await befehl('gewerk.zuordnen', {
                      gewerkId: zuordnen.gewerkId || null,
                      vorgaenge: zuordnen.vorgaenge,
                    })
                  )
                    setZuordnen({ ...zuordnen, vorgaenge: [] });
                }}
              >
                {zuordnen.vorgaenge.length} Vorgang/Vorgänge zuordnen
              </button>
            </span>
          </div>
          <ul className="gewerke-vorgaenge">
            {vorgaenge.map((v) => (
              <li key={v.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={zuordnen.vorgaenge.includes(v.id)}
                    onChange={(e) =>
                      setZuordnen({
                        ...zuordnen,
                        vorgaenge: e.target.checked
                          ? [...zuordnen.vorgaenge, v.id]
                          : zuordnen.vorgaenge.filter((x) => x !== v.id),
                      })
                    }
                  />{' '}
                  {v.nr} {v.name} <span className="leise">{v.gewerk || 'ohne Gewerk'}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </Dialog>
  );
}
