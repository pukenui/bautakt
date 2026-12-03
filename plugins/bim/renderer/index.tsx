import type { RendererPlugin } from '@bautakt/ui';
import hilfeModell from '../hilfe/modell.md?raw';
import './bim.css';
import { ModellAnsicht } from './ModellAnsicht.js';
import { setzen } from './zustand.js';
import type { SteuerAuftrag } from '@bautakt/kern/vertrag';

// Claude zeigt Bauteile (MCP, E-112): die Modellansicht wählt sie aus und zoomt heran
if (typeof window !== 'undefined')
  window.addEventListener('bautakt:steuern', (e) => {
    const a = (e as CustomEvent<SteuerAuftrag>).detail;
    if (a.bauteile?.length) setzen({ fokus: { refs: a.bauteile, nr: Date.now() } });
  });

/** Renderer-Teil des BIM-Plugins (B1): IFC-Viewer mit Bauteilliste und Eigenschaften. */
export const bimRenderer: RendererPlugin = {
  id: 'bim',
  ansichten: [{ id: 'bim.modell', titel: 'Modell', komponente: ModellAnsicht, hilfe: hilfeModell }],
};
