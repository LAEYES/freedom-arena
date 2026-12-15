/** Freedom Arena — Meshy UI asset registry.
 * Inventory reflects the 10 files in the validated import archive:
 * 6 primary models + 4 PBR variants. Missing planned models stay null.
 */
export const UI_ASSETS = {
  frame: "/assets/ui/fa-ui-frame-001.glb",
  hud: "/assets/ui/fa-ui-hud-001.glb",
  inventory: "/assets/ui/fa-ui-inv-001.glb",
  character: "/assets/ui/fa-ui-char-001.glb",
  skills: "/assets/ui/fa-ui-skill-001.glb",
  market: "/assets/ui/fa-ui-market-001.glb",
  crest: null,
  guild: null,
  map: null,
  quests: null,
} as const;

export const UI_ASSET_VARIANTS = {
  inventoryPbr: "/assets/ui/variants/fa-ui-inv-material-variant-001.glb",
  characterPbr: "/assets/ui/variants/fa-ui-char-material-variant-001.glb",
  skillsPbr: "/assets/ui/variants/fa-ui-skill-material-variant-001.glb",
  marketPbr: "/assets/ui/variants/fa-ui-market-material-variant-001.glb",
} as const;

export type UiAssetKey = keyof typeof UI_ASSETS;
export type UiAssetVariantKey = keyof typeof UI_ASSET_VARIANTS;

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

export const UI_ASSET_VARIANT_META: Record<UiAssetVariantKey, { label: string; base: UiAssetKey }> = {
  inventoryPbr: { label: "Inventaire — variante PBR", base: "inventory" },
  characterPbr: { label: "Personnage — variante PBR", base: "character" },
  skillsPbr: { label: "Compétences — variante PBR", base: "skills" },
  marketPbr: { label: "Marché — variante PBR", base: "market" },
};

export const UI_ASSET_AVAILABLE = (asset: UiAssetKey): boolean => UI_ASSETS[asset] !== null;
