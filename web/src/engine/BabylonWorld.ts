import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';

export type BabylonWorldOptions = {
  gridWidth?: number;
  gridHeight?: number;
  tileSize?: number;
  initialPlayerTile?: { x: number; y: number };
  antialias?: boolean;
};

export type BabylonWorldRuntime = {
  scene: Scene;
  camera: ArcRotateCamera;
  setPlayerTile(tile: { x: number; y: number }): void;
  dispose(): void;
};

const DEFAULT_GRID_WIDTH = 60;
const DEFAULT_GRID_HEIGHT = 40;
const DEFAULT_TILE_SIZE = 1;

function clampTile(value: number, gridSize: number): number {
  return Math.max(0, Math.min(gridSize - 1, Math.floor(value)));
}

/**
 * Creates the first Babylon.js rendering layer for Freedom Arena.
 * Gameplay coordinates remain integer grid coordinates; Babylon coordinates
 * are only a visual projection and never become the gameplay source of truth.
 */
export function createBabylonWorld(
  canvas: HTMLCanvasElement,
  options: BabylonWorldOptions = {},
): BabylonWorldRuntime {
  const gridWidth = Math.max(1, Math.floor(options.gridWidth ?? DEFAULT_GRID_WIDTH));
  const gridHeight = Math.max(1, Math.floor(options.gridHeight ?? DEFAULT_GRID_HEIGHT));
  const tileSize = Math.max(0.1, options.tileSize ?? DEFAULT_TILE_SIZE);
  const engine = new Engine(canvas, options.antialias ?? true, {
    preserveDrawingBuffer: false,
    stencil: true,
    adaptToDeviceRatio: true,
  });
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.025, 0.04, 0.075, 1);

  const halfWorldX = (gridWidth * tileSize) / 2;
  const halfWorldZ = (gridHeight * tileSize) / 2;
  const camera = new ArcRotateCamera(
    'freedom-arena-camera',
    -Math.PI / 4,
    Math.PI / 3.1,
    Math.max(18, Math.max(gridWidth, gridHeight) * tileSize * 0.82),
    new Vector3(0, 0, 0),
    scene,
  );
  camera.lowerBetaLimit = 0.25;
  camera.upperBetaLimit = Math.PI / 2.15;
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = Math.max(gridWidth, gridHeight) * tileSize * 1.8;
  camera.wheelPrecision = 35;
  camera.panningSensibility = 75;
  camera.attachControl(canvas, true);

  const ambient = new HemisphericLight(
    'freedom-arena-ambient',
    new Vector3(0.25, 1, 0.15),
    scene,
  );
  ambient.intensity = 0.78;
  const sun = new DirectionalLight(
    'freedom-arena-sun',
    new Vector3(-0.45, -1, 0.35),
    scene,
  );
  sun.position = new Vector3(20, 35, -20);
  sun.intensity = 0.72;

  const ground = MeshBuilder.CreateGround(
    'world-ground',
    { width: gridWidth * tileSize, height: gridHeight * tileSize, subdivisions: 1 },
    scene,
  );
  ground.position.y = -0.035;
  const groundMaterial = new StandardMaterial('world-ground-material', scene);
  groundMaterial.diffuseColor = new Color3(0.12, 0.22, 0.16);
  groundMaterial.specularColor = Color3.Black();
  ground.material = groundMaterial;

  const gridLines: Vector3[][] = [];
  for (let x = 0; x <= gridWidth; x += 1) {
    const offset = -halfWorldX + x * tileSize;
    gridLines.push([
      new Vector3(offset, 0.005, -halfWorldZ),
      new Vector3(offset, 0.005, halfWorldZ),
    ]);
  }
  for (let y = 0; y <= gridHeight; y += 1) {
    const offset = -halfWorldZ + y * tileSize;
    gridLines.push([
      new Vector3(-halfWorldX, 0.005, offset),
      new Vector3(halfWorldX, 0.005, offset),
    ]);
  }
  const grid = MeshBuilder.CreateLineSystem(
    'world-grid',
    { lines: gridLines, updatable: false },
    scene,
  );
  grid.color = new Color3(0.27, 0.39, 0.34);
  grid.alpha = 0.34;
  grid.isPickable = false;

  const player = MeshBuilder.CreateCapsule(
    'player-marker',
    { height: 1.15 * tileSize, radius: 0.24 * tileSize, tessellation: 8 },
    scene,
  );
  const playerMaterial = new StandardMaterial('player-marker-material', scene);
  playerMaterial.diffuseColor = new Color3(0.25, 0.72, 1);
  playerMaterial.emissiveColor = new Color3(0.035, 0.16, 0.24);
  player.material = playerMaterial;
  player.position.y = 0.58 * tileSize;

  const setPlayerTile = ({ x, y }: { x: number; y: number }) => {
    const tileX = clampTile(x, gridWidth);
    const tileY = clampTile(y, gridHeight);
    player.position.x = -halfWorldX + (tileX + 0.5) * tileSize;
    player.position.z = -halfWorldZ + (tileY + 0.5) * tileSize;
  };
  setPlayerTile(options.initialPlayerTile ?? { x: 32, y: 32 });

  camera.setTarget(Vector3.Zero());
  engine.runRenderLoop(() => {
    if (!scene.isDisposed()) scene.render();
  });

  const onResize = () => engine.resize();
  window.addEventListener('resize', onResize);

  let disposed = false;
  return {
    scene,
    camera,
    setPlayerTile,
    dispose() {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('resize', onResize);
      camera.detachControl();
      scene.dispose();
      engine.dispose();
    },
  };
}
