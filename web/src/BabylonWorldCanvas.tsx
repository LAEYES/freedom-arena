import { useEffect, useRef } from 'react';
import {
  Color3,
  MeshBuilder,
  PointerEventTypes,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { createBabylonWorld } from './engine/BabylonWorld';
import { loadAnimatedCharacter } from './engine/animation/loadAnimatedCharacter';
import {
  getPoiPosition,
  getTile,
  getZone,
  getZoneEnvironment,
  getZoneNpcs,
  getWorldEventPhase,
  getWorldEventPoint,
  type WorldEvent,
} from './world';
import type { ZonePresence } from './lib/realtime';
import type { PlayerBuilding } from './game';

type Signal = { type: 'poi' | 'npc' | 'event'; name: string; x: number; y: number };

type Props = {
  zoneId: string;
  waypoint: { x: number; y: number } | null;
  worldTile: { x: number; y: number };
  worldThreat: number;
  worldResources: number;
  explorationCount: number;
  factionInfluence: number;
  worldEvent: WorldEvent;
  worldEventAge: number;
  remotePlayers: ZonePresence[];
  buildings: PlayerBuilding[];
  onTileMove: (tileX: number, tileY: number) => void;
  onSignalSelect: (signal: Signal) => void;
};

const WIDTH = 60;
const HEIGHT = 40;

type BiomeStyle = {
  ground: Color3;
  accent: Color3;
  foliage: Color3;
  stone: Color3;
  building: Color3;
};

function getBiomeStyle(zoneId: string): BiomeStyle {
  if (zoneId === 'dustlands') return {
    ground: new Color3(0.39, 0.29, 0.17),
    accent: new Color3(0.82, 0.57, 0.25),
    foliage: new Color3(0.43, 0.42, 0.22),
    stone: new Color3(0.43, 0.35, 0.27),
    building: new Color3(0.49, 0.34, 0.22),
  };
  if (zoneId === 'eclipse-ridge') return {
    ground: new Color3(0.20, 0.23, 0.32),
    accent: new Color3(0.42, 0.31, 0.72),
    foliage: new Color3(0.25, 0.40, 0.48),
    stone: new Color3(0.34, 0.38, 0.49),
    building: new Color3(0.28, 0.25, 0.40),
  };
  return {
    ground: new Color3(0.12, 0.22, 0.16),
    accent: new Color3(0.31, 0.58, 0.48),
    foliage: new Color3(0.19, 0.38, 0.23),
    stone: new Color3(0.28, 0.31, 0.37),
    building: new Color3(0.25, 0.34, 0.43),
  };
}

function material(scene: ReturnType<typeof createBabylonWorld>['scene'], name: string, color: Color3) {
  const value = new StandardMaterial(name, scene);
  value.diffuseColor = color;
  value.specularColor = Color3.Black();
  return value;
}

function worldPosition(x: number, y: number) {
  return new Vector3(x - WIDTH / 2 + 0.5, 0, y - HEIGHT / 2 + 0.5);
}

function seededValue(x: number, y: number, salt: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Babylon renderer adapter for the existing 60×40 Freedom Arena world model. */
export function BabylonWorldCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<ReturnType<typeof createBabylonWorld> | null>(null);
  const heroRef = useRef<Awaited<ReturnType<typeof loadAnimatedCharacter>> | null>(null);
  const callbacksRef = useRef(props);
  callbacksRef.current = props;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runtime = createBabylonWorld(canvas, {
      gridWidth: WIDTH,
      gridHeight: HEIGHT,
      initialPlayerTile: props.worldTile,
    });
    runtimeRef.current = runtime;
    const { scene } = runtime;
    let cancelled = false;
    const playerMarker = scene.getMeshByName('player-marker');
    void loadAnimatedCharacter(scene, '/assets/3d/meshy-v2/hero/character.glb', {
      idle: '/assets/3d/meshy-v2/hero/idle.glb',
      walk: '/assets/3d/meshy-v2/hero/walk.glb',
      run: '/assets/3d/meshy-v2/hero/run.glb',
      special: '/assets/3d/meshy-v2/hero/special.glb',
    }).then((hero) => {
      if (cancelled || scene.isDisposed) {
        hero.dispose();
        return;
      }
      heroRef.current = hero;
      hero.root.position.copyFrom(worldPosition(callbacksRef.current.worldTile.x, callbacksRef.current.worldTile.y));
      hero.root.position.y = 0;
      playerMarker?.setEnabled(false);
    }).catch((error: unknown) => {
      // Keep the primitive player marker active when GLB files are not deployed yet.
      console.warn('[Freedom Arena] Meshy hero assets unavailable; using primitive fallback.', error);
    });
    const zone = getZone(props.zoneId);
    const biome = getBiomeStyle(zone.id);

    const ground = scene.getMeshByName('world-ground');
    const groundMaterial = ground?.material;
    if (groundMaterial instanceof StandardMaterial) {
      groundMaterial.diffuseColor = biome.ground;
    }

    const terrainMaterials = {
      water: material(scene, 'terrain-water', new Color3(0.035, 0.22, 0.38)),
      rock: material(scene, 'terrain-rock', biome.stone),
      wall: material(scene, 'terrain-wall', new Color3(0.075, 0.09, 0.14)),
    };
    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        const tile = getTile(x, y);
        if (tile.kind === 'ground') continue;
        const obstacle = MeshBuilder.CreateBox(
          'terrain-' + tile.kind + '-' + x + '-' + y,
          { width: 0.96, depth: 0.96, height: tile.kind === 'wall' ? 0.9 : 0.18 },
          scene,
        );
        const p = worldPosition(x, y);
        obstacle.position.set(p.x, tile.kind === 'wall' ? 0.42 : 0.06, p.z);
        obstacle.material = terrainMaterials[tile.kind];
        obstacle.isPickable = true;
      }
    }

    // Deterministic biome dressing: visual-only props, never collision or game-state authority.
    const foliageMaterial = material(scene, 'biome-foliage', biome.foliage);
    const accentMaterial = material(scene, 'biome-accent', biome.accent);
    for (let y = 3; y < HEIGHT - 3; y += 1) {
      for (let x = 3; x < WIDTH - 3; x += 1) {
        const roll = seededValue(x, y, zone.level);
        if (roll < 0.965 || !getTile(x, y).walkable) continue;
        const p = worldPosition(x, y);
        const isCrystal = zone.id === 'eclipse-ridge' && roll > 0.992;
        const prop = isCrystal
          ? MeshBuilder.CreatePolyhedron('biome-crystal-' + x + '-' + y, { type: 1, size: 0.42 }, scene)
          : MeshBuilder.CreateCylinder('biome-prop-' + x + '-' + y, {
              diameterTop: zone.id === 'dustlands' ? 0.12 : 0.28,
              diameterBottom: zone.id === 'dustlands' ? 0.38 : 0.12,
              height: zone.id === 'dustlands' ? 0.75 : 0.48,
              tessellation: 5,
            }, scene);
        prop.position.set(p.x, isCrystal ? 0.36 : 0.24, p.z);
        prop.material = isCrystal ? accentMaterial : foliageMaterial;
        prop.isPickable = false;
      }
    }

    const poiMaterial = material(scene, 'poi-material', biome.accent);
    zone.pointsOfInterest.forEach((name, index) => {
      const tile = getPoiPosition(zone, index);
      const p = worldPosition(tile.x, tile.y);
      // A low-poly landmark silhouette differentiates the existing POIs by zone.
      const building = MeshBuilder.CreateBox('poi-building-' + index, {
        width: zone.id === 'outpost' ? 1.15 : 0.9,
        depth: zone.id === 'outpost' ? 1.0 : 0.9,
        height: zone.id === 'eclipse-ridge' ? 1.65 : 1.1,
      }, scene);
      building.position.set(p.x, zone.id === 'eclipse-ridge' ? 0.82 : 0.55, p.z);
      building.material = material(scene, 'poi-building-material-' + index, biome.building);
      building.metadata = { signal: { type: 'poi', name, x: tile.x, y: tile.y } satisfies Signal };

      const marker = MeshBuilder.CreateCylinder('poi-' + index, {
        diameter: 0.38, height: 0.28, tessellation: 6,
      }, scene);
      marker.position.set(p.x, 1.22, p.z);
      marker.material = poiMaterial;
      marker.metadata = { signal: { type: 'poi', name, x: tile.x, y: tile.y } satisfies Signal };
    });

    const workshopMaterial = material(scene, 'player-workshop-material', new Color3(0.72, 0.48, 0.24));
    props.buildings.filter(building => building.zoneId === zone.id).forEach(building => {
      const p = worldPosition(building.x, building.y);
      const base = MeshBuilder.CreateBox('player-workshop-' + building.id, { width: 1.5, depth: 1.25, height: 0.85 }, scene);
      base.position.set(p.x, 0.43, p.z);
      base.material = workshopMaterial;
      base.isPickable = false;
      const roof = MeshBuilder.CreateCylinder('player-workshop-roof-' + building.id, { diameterTop: 0, diameterBottom: 1.8, height: 0.55, tessellation: 4 }, scene);
      roof.position.set(p.x, 1.1, p.z);
      roof.rotation.y = Math.PI / 4;
      roof.material = accentMaterial;
      roof.isPickable = false;
    });

    const npcs = getZoneNpcs(zone, props.worldThreat, props.worldResources, props.explorationCount);
    const npcMaterials = {
      Aegis: material(scene, 'npc-aegis', new Color3(0.36, 0.56, 0.88)),
      Nomads: material(scene, 'npc-nomads', new Color3(0.82, 0.63, 0.29)),
      Eclipse: material(scene, 'npc-eclipse', new Color3(0.62, 0.39, 0.78)),
      Neutral: material(scene, 'npc-neutral', new Color3(0.65, 0.68, 0.72)),
    };
    npcs.forEach((npc) => {
      const marker = MeshBuilder.CreateCapsule('npc-' + npc.id, {
        height: 0.9, radius: 0.22, tessellation: 8,
      }, scene);
      const p = worldPosition(npc.x, npc.y);
      marker.position.set(p.x, 0.46, p.z);
      marker.material = npcMaterials[npc.faction];
      marker.metadata = { signal: { type: 'npc', name: npc.name, x: npc.x, y: npc.y } satisfies Signal };
    });

    const eventPoint = getWorldEventPoint(props.worldEvent);
    const eventPhase = getWorldEventPhase(props.worldEvent, props.worldEventAge);
    const eventColor = eventPhase === 'expiring' ? new Color3(0.95, 0.25, 0.22)
      : eventPhase === 'urgent' ? new Color3(0.95, 0.62, 0.22)
      : new Color3(0.35, 0.78, 0.95);
    const eventMarker = MeshBuilder.CreateTorus('world-event-marker', {
      diameter: 1.15, thickness: 0.12, tessellation: 16,
    }, scene);
    const ep = worldPosition(eventPoint.x, eventPoint.y);
    eventMarker.position.set(ep.x, 0.16, ep.z);
    eventMarker.material = material(scene, 'event-material', eventColor);
    eventMarker.metadata = {
      signal: { type: 'event', name: props.worldEvent.title, x: eventPoint.x, y: eventPoint.y } satisfies Signal,
    };

    const remoteMaterial = material(scene, 'remote-player-material', new Color3(0.35, 0.82, 0.72));
    props.remotePlayers.filter((entry) => Date.now() - entry.updatedAt <= 15000).forEach((entry, index) => {
      const remote = MeshBuilder.CreateCylinder('remote-player-' + index, {
        diameter: 0.38, height: 0.82, tessellation: 8,
      }, scene);
      const p = worldPosition(entry.worldTile.x, entry.worldTile.y);
      remote.position.set(p.x, 0.42, p.z);
      remote.material = remoteMaterial;
      remote.isPickable = false;
    });

    if (props.waypoint) {
      const wp = worldPosition(props.waypoint.x, props.waypoint.y);
      const waypoint = MeshBuilder.CreateTorus('waypoint-marker', {
        diameter: 0.9, thickness: 0.07, tessellation: 20,
      }, scene);
      waypoint.position.set(wp.x, 0.12, wp.z);
      waypoint.material = poiMaterial;
      waypoint.isPickable = false;
    }

    const environment = getZoneEnvironment(zone, props.worldThreat, props.worldResources, props.explorationCount);
    if (environment.cycle === 'night') scene.ambientColor = new Color3(0.08, 0.1, 0.2);
    if (environment.weather === 'frost') scene.fogDensity = 0.006;
    if (environment.weather === 'mist' || environment.weather === 'storm') scene.fogDensity = 0.012;

    const pointerObserver = scene.onPointerObservable.add((pointerInfo) => {
      if (pointerInfo.type !== PointerEventTypes.POINTERDOWN) return;
      const pick = scene.pick(scene.pointerX, scene.pointerY);
      if (!pick?.hit || !pick.pickedPoint) return;
      const metadata = pick.pickedMesh?.metadata as { signal?: Signal } | undefined;
      if (metadata?.signal) {
        callbacksRef.current.onSignalSelect(metadata.signal);
        return;
      }
      const x = Math.floor(pick.pickedPoint.x + WIDTH / 2);
      const y = Math.floor(pick.pickedPoint.z + HEIGHT / 2);
      if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) callbacksRef.current.onTileMove(x, y);
    });

    return () => {
      scene.onPointerObservable.remove(pointerObserver);
      cancelled = true;
      heroRef.current?.dispose();
      heroRef.current = null;
      runtime.dispose();
      runtimeRef.current = null;
    };
  }, [props.zoneId, props.worldThreat, props.worldResources, props.explorationCount,
      props.factionInfluence, props.worldEvent.title, props.worldEvent.effect,
      props.worldEvent.intensity, props.worldEvent.faction, props.worldEventAge,
      props.remotePlayers, props.waypoint, props.buildings]);

  useEffect(() => {
    runtimeRef.current?.setPlayerTile(props.worldTile);
    if (heroRef.current) {
      heroRef.current.root.position.copyFrom(worldPosition(props.worldTile.x, props.worldTile.y));
      heroRef.current.root.position.y = 0;
    }
  }, [props.worldTile.x, props.worldTile.y]);

  return <canvas ref={canvasRef} className="world-babylon-canvas" aria-label="Freedom Arena 3D world" />;
}
