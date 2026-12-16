# Freedom Arena — Art Direction & UI System v1

## Intent

The interface is a tactical field console, not a generic fantasy dashboard. The player should read the world as an operational environment: location, threat, faction pressure, resources and current objective must be legible before secondary progression data.

## Visual pillars

1. **Frontier command interface** — compact, layered panels, restrained technical ornament, high information density without visual noise.
2. **Stylized science-fantasy** — cold blue steel and graphite foundations, cyan signal accents, muted gold for valuable resources and discoveries, controlled red for danger.
3. **World-first hierarchy** — map and current activity remain visually dominant; inventory, professions and codex are supporting systems.
4. **Tactile feedback** — clear hover, focus, selected, disabled, completed and urgent states. Motion is short and functional.
5. **Legibility over decoration** — typography, contrast and spacing take priority over glow and particle effects.

## Color tokens

| Token | Value | Use |
|---|---|---|
| Background | #070b12 | Global canvas |
| Surface | rgba(15,23,38,.92) | Panels |
| Surface elevated | #17263e | Cards and selected surfaces |
| Line | rgba(128,157,202,.22) | Default separators |
| Line strong | rgba(151,184,235,.48) | Interactive borders |
| Text | #edf3ff | Primary text |
| Muted | #9baac2 | Secondary text |
| Signal blue | #8fb7ed | Navigation and world data |
| Signal cyan | #78d5d0 | Confirmed / active / sync |
| Resource gold | #d9b879 | Crafting and rare discoveries |
| Threat red | #e98283 | Damage, danger, urgent states |

## Layout hierarchy

- **Global header:** game identity, environment/session status and player identity.
- **Player summary:** faction, level, XP, victories and equipped card.
- **World viewport:** primary interaction surface; terrain, POIs, NPCs, player, waypoint and event marker.
- **Tactical HUD:** zone, threat, faction pressure, cycle and weather.
- **Operations:** exploration, scenarios, encounters and quest objectives.
- **Progression:** inventory, resources, professions, workshop, artifacts and card collection.
- **Social/faction:** NPC memories and faction relationships.

The existing React structure is retained. This release adds a styling layer; it does not change game rules, save formats, economy authority or rendering engine selection.

## Component states

- Default: quiet surface, low-contrast border.
- Hover: subtle lift and stronger border; no layout shift.
- Focus: visible 2px cyan outline with 3px offset.
- Selected: stronger blue/cyan border and restrained outer ring.
- Disabled: reduced opacity, no hover animation, native disabled semantics.
- Completed: cyan/green-tinted border, not a full bright fill.
- Urgent: reserved red/gold accent; never use color alone to communicate status.

## Motion and accessibility

- Honor prefers-reduced-motion.
- Preserve keyboard focus visibility.
- Keep text readable against all panel backgrounds.
- Do not use color as the only signal for faction, rarity, urgency or completion.
- Keep touch targets at least 40 CSS px where practical.
- Mobile layout collapses to a single column; the map remains usable and controls wrap.
- Avoid excessive blur, glow and animation on low-power devices.

## Art pipeline direction

- World: low-poly stylized 3D with readable silhouettes, consistent scale and limited material families.
- Terrain: continuous 3D biome surfaces; walkability and collision are resolved by the simulation's internal coordinate model, never by a visible 2D tilemap.
- POIs: landmark silhouette + readable signal marker + interaction metadata.
- NPCs: faction color identity, unique silhouette or equipment, compact name/activity label.
- Cards: strong rarity hierarchy, consistent frame geometry, readable stats and selected/equipped state.
- VFX: event-specific color and shape language; effects must not obscure navigation or combat information.

## Validation checklist

- [ ] 320 px mobile viewport: no horizontal overflow.
- [ ] 768 px tablet viewport: map and HUD remain readable.
- [ ] 1440 px desktop viewport: primary world panel retains visual priority.
- [ ] Keyboard-only navigation and visible focus.
- [ ] Reduced-motion preference.
- [ ] Contrast review for muted labels and disabled controls.
- [ ] Screenshot review for day, night, mist, frost and storm states.
- [ ] Performance check on integrated/mobile GPUs.

## Scope of v1

Implemented in this change:
- design tokens and color system;
- panel/card depth and border hierarchy;
- button hover, selected and focus-visible states;
- responsive refinements;
- reduced-motion support;
- alignment of HUD, quests, cards and world surfaces.

Not implemented by this styling change:
- new game mechanics;
- real market transactions;
- server-authoritative combat or economy;
- new 3D assets or animations;
- multiplayer presence;
- changes to save data or database schema.

## Acceptance

The visual layer must not alter gameplay logic, player saves, world coordinates, Babylon.js feature flags or API behavior. The styling is additive and can be reverted independently.
