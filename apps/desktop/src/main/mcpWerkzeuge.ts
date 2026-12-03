import type { ProjektSitzung, SteuerAuftrag } from '@bautakt/kern';
import { kiEntwuerfeKennzeichnen, werkzeugAusfuehren } from '@bautakt/plugin-claude/werkzeuge';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { WerkzeugAntwort } from '../mcp/protokoll';
import { ANSICHTEN, BEREICHE, EXPORTE } from '../mcp/werkzeuge';
import type { ExportAuftrag } from './export';

/*
 * Ausführung der MCP-Werkzeuge im Main-Prozess (E-110, E-112). Alles läuft über die Sitzung
 * des geöffneten Projekts: Änderungen als Befehle (Undo, Protokoll mit Grund „Claude (MCP)“).
 */

export const GRUND = 'Claude (MCP)';

/** Was die Werkzeuge von der App brauchen (in Tests nachgebildet). */
export interface McpUmgebung {
  sitzung(): ProjektSitzung | null;
  /** PNG des Hauptfensters als Base64, null ohne Fenster */
  bildschirmfoto(): Promise<string | null>;
  steuern(auftrag: SteuerAuftrag): void;
  /** Export in eine feste Datei (ohne Dialog); liefert den Pfad */
  exportieren(auftrag: ExportAuftrag, ziel: string): Promise<string>;
}

/** Lesende Werkzeuge des Assistenten (E-97). */
const LESEND = new Set([
  'projekt_ueberblick',
  'plan_lesen',
  'kosten_lesen',
  'sollist_lesen',
  'modell_lesen',
  'befehle_beschreiben',
]);

const text = (t: string, fehler = false): WerkzeugAntwort => ({
  inhalt: [{ type: 'text', text: t }],
  ...(fehler ? { fehler: true } : {}),
});
const json = (x: unknown) => text(JSON.stringify(x, null, 1));

const befehlSchema = z.object({
  plugin: z.enum(BEREICHE),
  befehl: z.string().min(1).max(100),
  daten: z.unknown(),
});
const ansichtSchema = z.object({
  ansicht: z.enum(Object.keys(ANSICHTEN) as [string, ...string[]]).optional(),
  plan_id: z.string().max(100).optional(),
  vorgang_id: z.string().max(100).optional(),
  bauteile: z
    .array(z.object({ modell_id: z.string().min(1).max(100), globalid: z.string().min(1).max(64) }))
    .max(10_000)
    .optional(),
});
const exportSchema = z.object({
  art: z.enum(Object.keys(EXPORTE) as [string, ...string[]]),
  format: z.enum(['pdf', 'png', 'xlsx', 'xml']).optional(),
  ordner: z.string().min(1).max(1000),
  plan_id: z.string().max(100).optional(),
});
const ifcSchema = z.object({
  pfad: z.string().min(1).max(1000),
  modell_id: z.string().max(100).optional(),
});

/** Größte IFC-Datei, die über MCP eingelesen wird. */
const MAX_IFC = 1024 * 1024 * 1024;

function sicherName(name: string): string {
  return (
    name
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 150) || 'Export'
  );
}

/** Freier Dateiname im Ordner: „Name.pdf“, sonst „Name (2).pdf“ … (nie überschreiben). */
export function freierPfad(ordner: string, name: string, endung: string): string {
  for (let i = 1; i < 1000; i++) {
    const p = path.join(ordner, `${name}${i > 1 ? ` (${i})` : ''}.${endung}`);
    if (!fs.existsSync(p)) return p;
  }
  throw new Error('Kein freier Dateiname gefunden.');
}

export async function mcpWerkzeugAusfuehren(
  werkzeug: string,
  eingabe: unknown,
  u: McpUmgebung,
): Promise<WerkzeugAntwort> {
  // Bildschirmfoto und Ansicht gehen auch ohne Projekt
  if (werkzeug === 'bildschirmfoto') {
    const png = await u.bildschirmfoto();
    if (!png) return text('Kein Bautakt-Fenster offen.', true);
    return { inhalt: [{ type: 'image', data: png, mimeType: 'image/png' }] };
  }
  const s = u.sitzung();
  if (!s && werkzeug !== 'ansicht_zeigen')
    return text('In Bautakt ist kein Projekt geöffnet. Bitte zuerst ein Projekt öffnen.', true);

  try {
    if (LESEND.has(werkzeug) && s) {
      const r = await werkzeugAusfuehren(werkzeug, eingabe, {
        projektName: () => s.status().projektname,
        abfrage: (plugin, name, argumente) => s.abfrage(plugin, name, argumente),
        befehle: () => s.befehlsListe(),
        pruefen: (plugin, name, daten) => s.befehlPruefen(plugin, name, daten),
        vorschlagen: () => {
          throw new Error('Über MCP werden Befehle direkt ausgeführt (befehl_ausfuehren).');
        },
      });
      return text(r.text, r.fehler);
    }

    switch (werkzeug) {
      case 'befehl_ausfuehren': {
        if (!s) break;
        if (s.status().schreibgeschuetzt)
          return text('Das Projekt ist schreibgeschützt geöffnet.', true);
        const a = befehlSchema.parse(eingabe);
        const k = kiEntwuerfeKennzeichnen(a.daten ?? {});
        const e = s.befehl({ plugin: a.plugin, name: a.befehl, daten: k.daten, grund: GRUND });
        return json({
          ausgefuehrt: true,
          befehl_id: e.befehlId,
          eingefuegt: e.aenderungen
            .filter((x) => x.art === 'einfuegen')
            .map((x) => ({ tabelle: x.tabelle, id: x.id })),
          ...(k.felder.length ? { als_ki_entwurf_gekennzeichnet: k.felder } : {}),
        });
      }
      case 'rueckgaengig': {
        if (!s) break;
        return s.rueckgaengig()
          ? text('Letzter Schritt rückgängig gemacht.')
          : text('Es gibt nichts rückgängig zu machen.', true);
      }
      case 'ansicht_zeigen': {
        const a = ansichtSchema.parse(eingabe);
        const id = a.ansicht ? ANSICHTEN[a.ansicht] : undefined;
        if (!s && id && !id.startsWith('bibliothek') && !id.startsWith('statistik'))
          return text('In Bautakt ist kein Projekt geöffnet.', true);
        u.steuern({
          ...(id ? { ansicht: id } : {}),
          ...(a.plan_id ? { planId: a.plan_id } : {}),
          ...(a.vorgang_id ? { vorgangId: a.vorgang_id } : {}),
          ...(a.bauteile
            ? { bauteile: a.bauteile.map((b) => ({ m: b.modell_id, g: b.globalid })) }
            : {}),
        });
        return text('In Bautakt angezeigt.');
      }
      case 'exportieren': {
        if (!s) break;
        const a = exportSchema.parse(eingabe);
        const art = EXPORTE[a.art];
        if (!art) return text('Unbekannte Exportart.', true);
        const format = a.format ?? art.formate[0] ?? 'pdf';
        if (!art.formate.includes(format))
          return text(`${art.titel} gibt es als ${art.formate.join(' oder ')}.`, true);
        if (
          !path.isAbsolute(a.ordner) ||
          !fs.existsSync(a.ordner) ||
          !fs.statSync(a.ordner).isDirectory()
        )
          return text(`Der Ordner „${a.ordner}“ existiert nicht.`, true);
        const projektname = s.status().projektname;
        let planName = '';
        if (art.plan) {
          const plaene = s.abfrage('termine', 'plaene', undefined) as {
            id: string;
            name: string;
          }[];
          const plan = plaene.find((p) => p.id === a.plan_id);
          if (!plan)
            return text('Für diesen Export bitte plan_id angeben (aus projekt_ueberblick).', true);
          planName = plan.name;
        }
        const name = sicherName([projektname, planName, art.titel].filter(Boolean).join(' – '));
        const ziel = freierPfad(a.ordner, name, format);
        const parameter = art.plan
          ? {
              planId: a.plan_id,
              ersteller: '',
              zugeklappt: [],
              sollStandId: null,
              projektname,
              mtaAusgeblendet: [],
              mtaAktuell: true,
            }
          : { ersteller: '', ebene: 3, bezug: 'berechnung', projektname };
        const pfad = await u.exportieren(
          { format, ansicht: art.ansicht, parameter, aufloesung: 2, dateiname: name },
          ziel,
        );
        return text(`Gespeichert: ${pfad}`);
      }
      case 'ifc_einlesen': {
        if (!s) break;
        if (s.status().schreibgeschuetzt)
          return text('Das Projekt ist schreibgeschützt geöffnet.', true);
        const a = ifcSchema.parse(eingabe);
        if (!path.isAbsolute(a.pfad) || path.extname(a.pfad).toLowerCase() !== '.ifc')
          return text('Bitte den vollständigen Pfad einer .ifc-Datei angeben.', true);
        if (!fs.existsSync(a.pfad)) return text(`Die Datei wurde nicht gefunden: ${a.pfad}`, true);
        if (fs.statSync(a.pfad).size > MAX_IFC) return text('Die Datei ist größer als 1 GB.', true);
        const inhalt = new Uint8Array(fs.readFileSync(a.pfad));
        const dateiname = path.basename(a.pfad);
        if (!a.modell_id) {
          const e = await s.dateiImport('bim', 'ifc', inhalt, { dateiname });
          return json({
            eingelesen: dateiname,
            bericht: e.bericht,
            eingefuegt: (e.ergebnis?.aenderungen ?? [])
              .filter((x) => x.art === 'einfuegen' && x.tabelle === 'b_modell')
              .map((x) => x.id),
          });
        }
        // Neu einlesen (E-96): Vorschau berechnen und direkt übernehmen (E-110)
        const e = await s.dateiImport('bim', 'ifc-neu', inhalt, {
          dateiname,
          modellId: a.modell_id,
        });
        if (e.vorschau) {
          s.befehl({
            plugin: 'bim',
            name: e.vorschau.befehl,
            daten: e.vorschau.daten,
            grund: GRUND,
          });
          return json({
            neu_eingelesen: dateiname,
            bericht: e.bericht,
            aenderungen: e.vorschau.details,
          });
        }
        return json({ neu_eingelesen: dateiname, bericht: e.bericht });
      }
      default:
        return text(`Unbekanntes Werkzeug „${werkzeug}“.`, true);
    }
    return text('In Bautakt ist kein Projekt geöffnet.', true);
  } catch (e) {
    if (e instanceof z.ZodError)
      return text(
        `Ungültige Eingabe: ${e.issues.map((i) => `${i.path.join('.') || 'Eingabe'}: ${i.message}`).join('; ')}`,
        true,
      );
    return text((e as Error).message || String(e), true);
  }
}
