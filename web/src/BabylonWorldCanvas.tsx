import { useEffect, useRef } from 'react';
import {
  Color3,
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
  getWorldEventPoint,
  type WorldEvent,
} from './world';
import type { ZonePresence } from './lib/realtime';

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
  onTileMove: (tileX: number, tileY: number) => void;
  onSignalSelect: (signal: Signal) => void;
};

const WIDTH = 60;
const HEIGHT = 40;

function material(scene: ReturnType<typeof createBabylonWorld>['scene'], name: string, color: Color3) {
  const value = new StandardMaterial(name, scene);
  value.diffuseColor = color;
  value.specularColor = Color3.Black();
  return value;
}

function worldPosition(x: number, y: number) {
  return new Vector3(x - WIDTH / 2 + 0.5, 0, y - HEIGHT / 2 + 0.5);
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

    const terrainMaterials = {
      water: material(scene, 'terrain-water', new Color3(0.035, 0.22, 0.38)),
      rock: material(scene, 'terrain-rock', new Color3(0.28, 0.31, 0.37)),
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

    const zone = getZone(props.zoneId);
    const poiMaterial = material(scene, 'poi-material', new Color3(0.88, 0.68, 0.29));
    zone.pointsOfInterest.forEach((name, index) => {
      const tile = getPoiPosition(zone, index);
      const marker = MeshBuilder.CreateCylinder('poi-' + index, {
        diameter: 0.58, height: 0.72, tessellation: 6,
      }, scene);
      const p = worldPosition(tile.x, tile.y);
      marker.position.set(p.x, 0.42, p.z);
      marker.material = poiMaterial;
      marker.metadata = { signal: { type: 'poi', name, x: tile.x, y: tile.y } satisfies Signal };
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
    const eventMarker = MeshBuilder.CreateTorus('world-event-marker', {
      diameter: 1.15, thickness: 0.12, tessellation: 16,
    }, scene);
    const ep = worldPosition(eventPoint.x, eventPoint.y);
    eventMarker.position.set(ep.x, 0.16, ep.z);
    eventMarker.material = material(scene, 'event-material', new Color3(0.88, 0.35, 0.31));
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
      runtime.dispose();
      runtimeRef.current = null;
    };
    // The scene is rebuilt only when the zone's authored visual state changes.
  }, [props.zoneId, props.worldThreat, props.worldResources, props.explorationCount,
      props.factionInfluence, props.worldEvent.title, props.worldEvent.effect,
      props.worldEvent.intensity, props.worldEvent.faction, props.remotePlayers, props.waypoint]);

  useEffect(() => {
    runtimeRef.current?.setPlayerTile(props.worldTile);
  }, [props.worldTile.x, props.worldTile.y]);

  return <canvas ref={canvasRef} className="world-babylon-canvas" aria-label="Freedom Arena 3D world" />;
}
