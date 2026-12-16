import { useEffect, useRef } from 'react';
import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PointerEventTypes,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { createBabylonWorld } from './engine/BabylonWorld';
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


function createWorldNameplate(
  scene: ReturnType<typeof createBabylonWorld>['scene'],
  id: string,
  title: string,
  subtitle: string,
  position: Vector3,
  accent: string,
) {
  const texture = new DynamicTexture('nameplate-texture-' + id, { width: 512, height: 128 }, scene, true);
  texture.hasAlpha = true;
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(7, 12, 21, 0.88)';
  ctx.beginPath();
  ctx.roundRect(5, 5, 502, 118, 18);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();
  texture.drawText(title.slice(0, 28), 24, 57, 'bold  thirtypx Arial', '#f7f1e7', undefined, undefined, true);
  texture.drawText(subtitle.slice(0, 42), 24, 94, '22px Arial', '#b9c5d5', undefined, undefined, true);
  texture.update();
  const plane = MeshBuilder.CreatePlane('world-nameplate-' + id, { width: 2.15, height: 0.54 }, scene);
  plane.position.copyFrom(position);
  plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
  plane.isPickable = false;
  const plateMaterial = new StandardMaterial('world-nameplate-material-' + id, scene);
  plateMaterial.diffuseTexture = texture;
  plateMaterial.opacityTexture = texture;
  plateMaterial.emissiveColor = Color3.White();
  plateMaterial.disableLighting = true;
  plateMaterial.backFaceCulling = false;
  plane.material = plateMaterial;
  return plane;
}

function worldPosition(x: number, y: number) {
  return new Vector3(x - WIDTH / 2 + 0.5, 0, y - HEIGHT / 2 + 0.5);
}

function factionPalette(faction: 'Aegis' | 'Nomads' | 'Eclipse') {
  if (faction === 'Aegis') return { primary: new Color3(0.20, 0.34, 0.53), trim: new Color3(0.48, 0.72, 0.96), glow: new Color3(0.12, 0.48, 0.72) };
  if (faction === 'Nomads') return { primary: new Color3(0.48, 0.31, 0.17), trim: new Color3(0.88, 0.65, 0.30), glow: new Color3(0.55, 0.29, 0.10) };
  return { primary: new Color3(0.25, 0.20, 0.40), trim: new Color3(0.65, 0.48, 0.92), glow: new Color3(0.35, 0.16, 0.72) };
}

function seededValue(x: number, y: number, salt: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Babylon renderer adapter for the existing 60×40 Freedom Arena world model. */
export function BabylonWorldCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<ReturnType<typeof createBabylonWorld> | null>(null);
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

    // Deterministic, instanced biome dressing: visual-only props, never collision or game-state authority.
    const foliageMaterial = material(scene, 'biome-foliage', biome.foliage);
    const accentMaterial = material(scene, 'biome-accent', biome.accent);
    const dustRockMaterial = material(scene, 'dustlands-rock-prop', new Color3(0.43, 0.31, 0.20));
    const dustScrapMaterial = material(scene, 'dustlands-scrap-prop', new Color3(0.56, 0.43, 0.28));
    const ironOreMaterial = material(scene, 'dustlands-iron-ore-prop', new Color3(0.38, 0.43, 0.49));
    const dustRockSource = MeshBuilder.CreatePolyhedron('dustlands-rock-source', { type: 1, size: 0.38 }, scene);
    dustRockSource.material = dustRockMaterial;
    dustRockSource.isVisible = false;
    const dustScrapSource = MeshBuilder.CreateBox('dustlands-scrap-source', { width: 0.48, height: 0.08, depth: 0.18 }, scene);
    dustScrapSource.material = dustScrapMaterial;
    dustScrapSource.isVisible = false;
    const ironOreSource = MeshBuilder.CreatePolyhedron('dustlands-iron-ore-source', { type: 2, size: 0.34 }, scene);
    ironOreSource.material = ironOreMaterial;
    ironOreSource.isVisible = false;
    const crystalSource = MeshBuilder.CreatePolyhedron('eclipse-crystal-source', { type: 1, size: 0.38 }, scene);
    crystalSource.material = accentMaterial;
    crystalSource.isVisible = false;
    const dryShrubSource = MeshBuilder.CreateCylinder('dry-shrub-source', { diameterTop: 0.06, diameterBottom: 0.34, height: 0.55, tessellation: 5 }, scene);
    dryShrubSource.material = foliageMaterial;
    dryShrubSource.isVisible = false;
    for (let y = 3; y < HEIGHT - 3; y += 1) {
      for (let x = 3; x < WIDTH - 3; x += 1) {
        const roll = seededValue(x, y, zone.level);
        if (roll < 0.965 || !getTile(x, y).walkable) continue;
        const p = worldPosition(x, y);
        const isCrystal = zone.id === 'eclipse-ridge' && roll > 0.992;
        const isIronOre = zone.id === 'dustlands' && roll > 0.988;
        const source = zone.id === 'dustlands'
          ? (isIronOre ? ironOreSource : roll > 0.982 ? dustScrapSource : dustRockSource)
          : isCrystal ? crystalSource : dryShrubSource;
        const prop = source.createInstance('biome-prop-' + x + '-' + y);
        prop.position.set(p.x, isCrystal || isIronOre ? 0.28 : 0.18, p.z);
        prop.rotation.y = seededValue(x, y, 19) * Math.PI * 2;
        const scale = 0.65 + seededValue(x, y, 31) * 0.7;
        prop.scaling.set(scale, scale * (0.75 + seededValue(x, y, 43) * 0.6), scale);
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
      runtime.shadowGenerator.addShadowCaster(building);
      building.metadata = { signal: { type: 'poi', name, x: tile.x, y: tile.y } satisfies Signal };

      const marker = MeshBuilder.CreateCylinder('poi-' + index, {
        diameter: 0.38, height: 0.28, tessellation: 6,
      }, scene);
      marker.position.set(p.x, 1.22, p.z);
      marker.material = poiMaterial;
      runtime.shadowGenerator.addShadowCaster(marker);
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

    // Three faction architecture silhouettes. They are decorative landmarks only.
    const factionAnchors = [
      { id: 'Aegis' as const, dx: 2.8, dz: 2.0 },
      { id: 'Nomads' as const, dx: -2.8, dz: 2.0 },
      { id: 'Eclipse' as const, dx: 0, dz: -2.8 },
    ];
    const factionRoot = getPoiPosition(zone, 0);
    const factionOrigin = worldPosition(factionRoot.x, factionRoot.y);
    for (const entry of factionAnchors) {
      const palette = factionPalette(entry.id);
      const primary = material(scene, 'faction-' + entry.id.toLowerCase() + '-primary', palette.primary);
      const trim = material(scene, 'faction-' + entry.id.toLowerCase() + '-trim', palette.trim);
      const glow = material(scene, 'faction-' + entry.id.toLowerCase() + '-glow', palette.glow);
      const x = factionOrigin.x + entry.dx;
      const z = factionOrigin.z + entry.dz;
      const plinth = MeshBuilder.CreateBox('faction-' + entry.id.toLowerCase() + '-plinth', { width: 1.65, depth: 1.45, height: 0.22 }, scene);
      plinth.position.set(x, 0.11, z);
      plinth.material = primary;
      plinth.isPickable = false;
      const structure = entry.id === 'Nomads'
        ? MeshBuilder.CreateCylinder('faction-nomads-caravan-spire', { diameterTop: 0.28, diameterBottom: 0.92, height: 1.65, tessellation: 6 }, scene)
        : entry.id === 'Eclipse'
          ? MeshBuilder.CreatePolyhedron('faction-eclipse-obelisk', { type: 1, size: 0.82 }, scene)
          : MeshBuilder.CreateBox('faction-aegis-bastion', { width: 0.95, depth: 0.82, height: 1.25 }, scene);
      structure.position.set(x, entry.id === 'Eclipse' ? 0.95 : 0.74, z);
      structure.material = primary;
      structure.isPickable = false;
      const crest = MeshBuilder.CreateTorus('faction-' + entry.id.toLowerCase() + '-crest', { diameter: 0.66, thickness: 0.08, tessellation: 8 }, scene);
      crest.position.set(x, 1.72, z);
      crest.material = trim;
      crest.isPickable = false;
      const beacon = MeshBuilder.CreateSphere('faction-' + entry.id.toLowerCase() + '-beacon', { diameter: 0.16, segments: 6 }, scene);
      beacon.position.set(x, 2.12, z);
      beacon.material = glow;
      beacon.isPickable = false;
    }

    // Meshy assets are intentionally not auto-placed: manifest classification is still pending.
    // Runtime references are added only after visual role, pivot, scale and collision review.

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
      createWorldNameplate(
        scene,
        npc.id,
        npc.name,
        npc.role + ' · ' + npc.faction,
        new Vector3(p.x, 1.42, p.z),
        npc.faction === 'Aegis' ? '#83c8ff' : npc.faction === 'Nomads' ? '#e7bd72' : npc.faction === 'Eclipse' ? '#c29aff' : '#c4ccd8',
      );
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
    createWorldNameplate(
      scene,
      'world-event',
      props.worldEvent.title,
      'ÉVÉNEMENT · ' + eventPhase.toUpperCase(),
      new Vector3(ep.x, 1.05, ep.z),
      eventPhase === 'expiring' ? '#ff756d' : eventPhase === 'urgent' ? '#f5b75e' : '#72dbe8',
    );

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
    const ambientLight = scene.getLightByName('freedom-arena-ambient');
    if (ambientLight) ambientLight.intensity = environment.cycle === 'night' ? 0.48 : 0.82;
    scene.fogColor = environment.cycle === 'night'
      ? new Color3(0.055, 0.075, 0.14)
      : biome.ground.scale(0.72).add(new Color3(0.08, 0.11, 0.13));
    scene.fogDensity = environment.weather === 'frost' ? 0.006
      : environment.weather === 'mist' || environment.weather === 'storm' ? 0.012 : 0.0028;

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
      runtime.dispose();
      runtimeRef.current = null;
    };
  }, [props.zoneId, props.worldThreat, props.worldResources, props.explorationCount,
      props.factionInfluence, props.worldEvent.title, props.worldEvent.effect,
      props.worldEvent.intensity, props.worldEvent.faction, props.worldEventAge]);

  // Dynamic overlays update independently; they must not recreate the WebGL engine or terrain.
  useEffect(() => {
    const scene = runtimeRef.current?.scene;
    if (!scene) return;
    for (const mesh of [...scene.meshes]) {
      if (mesh.name.startsWith('remote-player-') ||
          mesh.name === 'waypoint-marker' ||
          mesh.name.startsWith('player-workshop-')) mesh.dispose();
    }
    const remoteMaterial = scene.getMaterialByName('remote-player-material');
    if (remoteMaterial) {
      callbacksRef.current.remotePlayers
        .filter(entry => Date.now() - entry.updatedAt <= 15000)
        .forEach((entry, index) => {
          const remote = MeshBuilder.CreateCylinder('remote-player-' + index, {
            diameter: 0.38, height: 0.82, tessellation: 8,
          }, scene);
          const p = worldPosition(entry.worldTile.x, entry.worldTile.y);
          remote.position.set(p.x, 0.42, p.z);
          remote.material = remoteMaterial;
          remote.isPickable = false;
        });
    }
    const waypointValue = callbacksRef.current.waypoint;
    const poiMaterial = scene.getMaterialByName('poi-material');
    if (waypointValue && poiMaterial) {
      const wp = worldPosition(waypointValue.x, waypointValue.y);
      const waypoint = MeshBuilder.CreateTorus('waypoint-marker', {
        diameter: 0.9, thickness: 0.07, tessellation: 20,
      }, scene);
      waypoint.position.set(wp.x, 0.12, wp.z);
      waypoint.material = poiMaterial;
      waypoint.isPickable = false;
    }
    const workshopMaterial = scene.getMaterialByName('player-workshop-material');
    const accentMaterial = scene.getMaterialByName('biome-accent');
    if (workshopMaterial && accentMaterial) {
      callbacksRef.current.buildings
        .filter(building => building.zoneId === callbacksRef.current.zoneId)
        .forEach(building => {
          const p = worldPosition(building.x, building.y);
          const base = MeshBuilder.CreateBox('player-workshop-' + building.id, {
            width: 1.5, depth: 1.25, height: 0.85,
          }, scene);
          base.position.set(p.x, 0.43, p.z);
          base.material = workshopMaterial;
          base.isPickable = false;
          const roof = MeshBuilder.CreateCylinder('player-workshop-roof-' + building.id, {
            diameterTop: 0, diameterBottom: 1.8, height: 0.55, tessellation: 4,
          }, scene);
          roof.position.set(p.x, 1.1, p.z);
          roof.rotation.y = Math.PI / 4;
          roof.material = accentMaterial;
          roof.isPickable = false;
        });
    }
  }, [props.zoneId, props.remotePlayers, props.waypoint, props.buildings]);

  useEffect(() => {
    runtimeRef.current?.setPlayerTile(props.worldTile);
  }, [props.worldTile.x, props.worldTile.y]);

  return <canvas ref={canvasRef} className="world-babylon-canvas" aria-label="Freedom Arena 3D world" />;
}
