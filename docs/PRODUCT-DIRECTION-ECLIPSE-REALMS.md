# Freedom Arena — Product direction & hit-game roadmap

**Product codename:** Eclipse Realms  
**Status:** product direction v1.0 — implementation in progress  
**North star:** a living fantasy frontier in which every expedition changes the player's character, faction standing, and the shared world.

This plan is an execution strategy, not a claim that commercial success can be guaranteed. The game earns retention through meaningful play, social belonging, mastery, and fair progression—not artificial friction or pay-to-win.

## 1. The promise

"Every expedition leaves a mark."

Players enter a fractured frontier, choose one of three factions (Aegis, Nomads, Eclipse), explore a readable 3D world, discover resources and secrets, fight tactical encounters, craft useful artifacts, and influence territorial events. Their actions should create visible consequences for their character and, once server-authoritative world state is ready, for their community.

## 2. The core session loop

1. **Read the world:** inspect the current zone, threat, weather, faction pressure, and live event.
2. **Choose an objective:** exploration, gathering, NPC contract, dungeon route, boss preparation, or faction operation.
3. **Travel with intent:** navigate the tile world, discover landmarks, manage risk, and meet other players.
4. **Resolve a challenge:** tactical combat with clear telegraphs, meaningful positioning, abilities, and cooperative roles.
5. **Earn a legible reward:** XP, materials, reputation, profession progress, collection pieces, or crafting recipes.
6. **Make a lasting choice:** craft, equip, trade, build, unlock a route, or contribute to a faction objective.
7. **See the consequence:** zone conditions, NPC relationships, event control, and future opportunities respond to player actions.

A 10–20 minute session should deliver one complete objective and one visible progression step. Longer sessions should add cooperation and deeper mastery, not mandatory grinding.

## 3. Differentiators

- **Living frontier:** world events rotate between zones and create reasons to travel. Events must have clear start/end states, contribution tracking, and rewards.
- **Faction identity:** three factions with distinct visual language, NPCs, progression tracks, and cooperative goals. Faction choice must not permanently block core content.
- **Tactical action:** readable hybrid combat, terrain interactions, telegraphed boss attacks, active defense, and group synergies.
- **Player economy:** gathering → refining → crafting → trading. Prices, stock, ownership, and transactions must become server-authoritative before public economic competition.
- **Artifact collection:** equipment choices change builds and play style. Rarity should create goals, not make spending a combat advantage.
- **Procedural discovery:** deterministic seeds, authored landmarks, biome rules, and hand-authored encounter beats. Procedural content must be curated for quality and navigability.

## 4. First playable release — strict scope

The first public-quality slice should include:

- one polished social hub and three connected frontier zones;
- one complete onboarding journey (name, faction, movement, first POI, first fight, first craft);
- one hero with a complete animation set and a small set of readable enemies;
- three combat archetypes or build paths with distinct strengths;
- one repeatable expedition loop with daily/weekly contracts;
- one elite encounter and one multi-phase boss;
- gathering, two professions, a small recipe set, and a working workshop;
- one shared event with contribution and reward settlement;
- player presence and party formation, with server-side validation;
- responsive mobile/desktop UI, accessibility settings, and performance budgets.

Do not expand the number of zones, classes, or item families until this slice is coherent, stable, and fun in repeated playtests.

## 5. Retention and progression

**First 5 minutes:** player understands the fantasy, moves immediately, sees another player or a living NPC, and completes a small objective.

**First 20 minutes:** player chooses a faction, wins or meaningfully resolves a first encounter, receives a useful reward, and sees the next objective.

**First 3 sessions:** player unlocks a profession milestone, crafts or equips a meaningful item, and contributes to a shared event.

**Long-term:** build experimentation, faction seasons, boss mastery, social groups, collection completion, crafting specialization, and world-changing community goals.

Daily and weekly contracts should be optional catch-up-friendly objectives. Avoid streak loss punishment, energy systems that block play, loot boxes with paid power, and progression balanced around excessive repetition.

## 6. Combat quality bar

- Server-authoritative damage, cooldowns, drops, and reward settlement.
- Telegraphs communicate area, timing, and consequence before impact.
- Positioning, line of sight, terrain, and cooperation affect outcomes.
- Every archetype has a useful role; no single build dominates every encounter.
- Defeat teaches a readable lesson and offers a recovery path.
- Combat is deterministic enough to test and replay, while presentation remains responsive.

## 7. Economy and fairness

- Keep resource definitions, recipes, and item sinks in versioned catalogs.
- Use server-side atomic transactions for trade, crafting, rewards, and ownership.
- Maintain an immutable ledger for currency and high-value item movement.
- Add rate limits, idempotency keys, validation, and anti-duplication checks.
- No real-money purchase may grant a competitive combat advantage.
- Monetization candidate: cosmetic outfits, emotes, visual effects, account convenience that does not alter competitive power, and optional supporter bundles. Disclose all prices and contents clearly.

The current market quote display is informational only; it must not be presented as a functioning exchange until buy/sell transactions and persistence exist.

## 8. World and 3D production pipeline

- Preserve the logical grid as the source of truth; Babylon.js is presentation and interaction.
- Validate each Meshy GLB/FBX: file integrity, scale, pivot, skeleton, animation names, materials, draw calls, and mobile memory cost.
- Keep a procedural fallback for missing assets.
- Stream world chunks and dispose distant assets; avoid rebuilding the full scene for player-only changes.
- Define collision, interaction, ownership, and harvesting in the logical model—not in mesh metadata.
- Maintain a device profile for mobile, mid-range PC, and high-end PC. Ray tracing stays disabled for the target baseline.

## 9. Trust, safety, and multiplayer readiness

Before opening public competitive play, require server authority for player identity, position validation, combat, loot, crafting, trade, faction score, and event settlement. Add abuse reporting, mute/block, moderation audit trails, rate limits, backups, restore drills, and privacy-conscious telemetry. Presence alone is not proof of multiplayer simulation or secure persistence.

## 10. Product metrics and release gates

Measure with privacy-conscious, consent-aware analytics:

- onboarding completion and time to first meaningful action;
- first-session objective completion;
- day-1, day-7, and day-30 return rates by cohort;
- objective completion and abandonment by step;
- party formation and cooperative event participation;
- combat outcome distribution by build and level;
- crash-free sessions, load time, frame-time percentiles, and memory use;
- economy inflation, item concentration, and suspicious transaction rates.

Do not optimize a metric in isolation. Pair retention with player satisfaction, fair progression, stability, and qualitative playtest findings. Release gates must be based on observed cohorts, not invented industry targets.

## 11. Execution order

### P0 — Make the existing loop reliable
- Fix blocked spawn coordinates and preserve legacy save compatibility.
- Establish deterministic tests for movement, combat, rewards, crafting, and persistence.
- Repair and verify Hostinger deployment; separate build success from deployment success.
- Validate the existing Meshy manifest and runtime asset paths.

### P1 — Make the first 20 minutes compelling
- Replace the generic objective list with a guided first expedition.
- Add combat telegraphs, active abilities, readable enemy intent, and a first elite.
- Turn one world event into a complete contribution/reward loop.
- Add daily/weekly contracts with server-validated completion.

### P2 — Make the world social and persistent
- Parties, shared objectives, guild/crew identity, and cooperative boss encounters.
- Server-authoritative inventory, crafting, market transactions, and event state.
- Faction campaign with seasonal reset rules and persistent cosmetic recognition.

### P3 — Scale content and operations
- More biomes, dungeons, bosses, professions, recipes, and cosmetics.
- Content authoring tools, live-ops scheduling, moderation operations, and telemetry dashboards.
- Load testing, regional deployment, recovery drills, and release automation.

## 12. Definition of done

A feature is not complete because it renders a panel or changes local state. It is complete only when:
1. the player-facing flow is understandable;
2. state transitions are validated and persisted at the correct authority boundary;
3. errors, reconnects, and duplicate requests are handled;
4. tests cover success, failure, and legacy data;
5. the feature works on the supported mobile and desktop profiles;
6. telemetry can show whether the feature is used and whether it improves the experience.

**Immediate engineering finding:** the current starter player and zone transition used tile (0,0), while the world generator marks map edges as walls. The hit-game foundation branch corrects this by spawning at a walkable central tile and repairing legacy saves whose stored position is blocked.
