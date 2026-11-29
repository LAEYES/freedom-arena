/** Freedom Arena — Meshy UI asset registry.
 * Binary GLB files are expected in /public/assets/ui/ (see README in that folder).
 */
export const UI_ASSETS = {
  frame: "/assets/ui/fa-ui-frame-001.glb",
  crest: "/assets/ui/fa-ui-crest-001.glb",
  hud: "/assets/ui/fa-ui-hud-001.glb",
  inventory: "/assets/ui/fa-ui-inv-001.glb",
  character: "/assets/ui/fa-ui-char-001.glb",
  skills: "/assets/ui/fa-ui-skill-001.glb",
  market: "/assets/ui/fa-ui-market-001.glb",
  guild: "/assets/ui/fa-ui-guild-001.glb",
  map: "/assets/ui/fa-ui-map-001.glb",
  quests: "/assets/ui/fa-ui-quest-001.glb",
} as const;

export type UiAssetKey = keyof typeof UI_ASSETS;

export const UI_ASSET_META: Record<UiAssetKey, { label: string; aspect: number }> = {
  frame: { label: "Cadre universel", aspect: 1.6 },
  crest: { label: "Blason", aspect: 1 },
  hud: { label: "HUD principal", aspect: 2.8 },
  inventory: { label: "Inventaire", aspect: 0.72 },
  character: { label: "Équipement personnage", aspect: 0.72 },
  skills: { label: "Compétences", aspect: 3.2 },
  market: { label: "Marché", aspect: 0.72 },
  guild: { label: "Guilde", aspect: 0.72 },
  map: { label: "Carte du monde", aspect: 1.32 },
  quests: { label: "Journal de quêtes", aspect: 0.72 },
};
