# Freedom Arena — art direction and gameplay presentation

## Visual north star

The supplied reference image is the approved visual target for the playable world and HUD. It defines a third-person fantasy action MMORPG presentation, not an isometric strategy view.

### World composition

- Camera: over-the-shoulder third-person follow camera, behind and slightly above the controlled hero.
- Environment: a broad alpine valley with a monumental fortified city, mountain skyline, waterfalls, stone bridges, forest edges, grasslands, paths, banners, market stalls and blacksmith spaces.
- World readability: keep the player silhouette and route readable; use landmarks, skyline layers, lighting and color contrast to communicate distance and direction.
- Art style: premium stylized fantasy with detailed hand-authored-looking materials, warm sunlight, cool mountain distance, saturated but controlled vegetation, emissive magical landmarks.
- Atmosphere: time of day, weather, fog, ambient particles, water and foliage motion. Effects must be quality-scalable on mobile.
- Character: persistent visible hero with armor silhouette, cloth/cape motion, weapon attachment points and animation states (idle, locomotion, sprint, attack, hit, dodge, interact, death).

### HUD layout

1. Top-left: player portrait, name, level, HP and resource/energy bars.
2. Left rail: quests, inventory, equipment, abilities, crafting, commerce and guild.
3. Top-center: time-of-day and weather/temperature.
4. Top-right: circular minimap, compass, nearby activity markers, region name and coordinates.
5. Bottom-left: chat channels and message composer.
6. Bottom-center: eight-slot ability/action bar with cooldown and key labels.
7. Bottom-right: optional development telemetry (FPS, render time, loaded chunks, biome and GPU memory); hidden in release builds.
8. Bottom-right edge: social, journal/map, guild and settings shortcuts.

### Gameplay implied by the reference

- Explore a continuous world with navigable paths, elevation, landmarks and POIs.
- Accept and track quests; show objective markers in the world and minimap.
- Gather resources and interact with visible nodes.
- Use contextual interaction with NPCs, merchants, crafting stations and guild services.
- Equip abilities and trigger them through the action bar.
- Fight in real time with movement, attack, defense, dodge, skill cooldowns, hit reactions and enemy telegraphs.
- Keep player level, inventory, equipment, currency, quest state and world coordinates persistent.
- Show other players and social presence without allowing the renderer to own multiplayer state.

## Technical interpretation

- Babylon.js owns 3D rendering, camera, lighting, animation, materials, particles and picking.
- The simulation kernel owns authoritative movement, collision, combat, resource, crafting and economy rules.
- React owns HUD composition and translates user intent into typed game commands.
- Picking an object only requests an interaction; the simulation validates range, state, costs and result.
- The current legacy world is 60 × 40. The new simulation kernel is 64 × 64. Do not mix their coordinates until a versioned world adapter and migration tests exist.
- Meshy assets must be loaded through an asset manifest with explicit scale, pivot, collision proxy, LOD and animation mapping. A missing asset must degrade to a documented placeholder, not break the scene.
- The debug telemetry panel must be removable and must not run expensive GPU queries every frame.

## Acceptance criteria

- Third-person camera follows the player without controlling gameplay coordinates.
- The player remains visually anchored in the lower central portion of the viewport when moving through the world.
- HUD remains legible at 16:9 desktop and narrow mobile aspect ratios.
- The player can navigate, interact, gather, fight and receive feedback without leaving the world view.
- World and HUD display the same player/world state; no duplicate source of truth.
- Reduced-motion and low-quality rendering modes are supported.
