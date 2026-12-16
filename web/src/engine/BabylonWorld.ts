import {
  FollowCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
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
  camera: FollowCamera;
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
  const camera = new FollowCamera(
    'freedom-arena-third-person-camera',
    new Vector3(0, 5.2, -10.5),
    scene,
  );
  camera.radius = 10.5 * tileSize;
  camera.heightOffset = 4.8 * tileSize;
  camera.rotationOffset = 180;
  camera.cameraAcceleration = 0.045;
  camera.maxCameraSpeed = 18 * tileSize;
  camera.lowerRadiusLimit = 5 * tileSize;
  camera.upperRadiusLimit = 18 * tileSize;
  camera.wheelDeltaPercentage = 0.012;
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
  // Procedural hero fallback: a readable armored silhouette until validated Meshy GLBs are installed.
  // The invisible root remains the camera target and gameplay-to-render transform.
  player.isVisible = false;
  player.isPickable = false;
  player.position.y = 0.58 * tileSize;
  const armor = new StandardMaterial('hero-armor-material', scene);
  armor.diffuseColor = new Color3(0.16, 0.22, 0.31);
  armor.specularColor = new Color3(0.42, 0.46, 0.52);
  const gold = new StandardMaterial('hero-gold-trim-material', scene);
  gold.diffuseColor = new Color3(0.72, 0.48, 0.19);
  gold.emissiveColor = new Color3(0.08, 0.035, 0.006);
  const cloth = new StandardMaterial('hero-crimson-cloak-material', scene);
  cloth.diffuseColor = new Color3(0.34, 0.045, 0.055);
  const skin = new StandardMaterial('hero-skin-material', scene);
  skin.diffuseColor = new Color3(0.62, 0.39, 0.25);
  const steel = new StandardMaterial('hero-blade-material', scene);
  steel.diffuseColor = new Color3(0.48, 0.72, 0.82);
  steel.emissiveColor = new Color3(0.035, 0.09, 0.12);

  const heroPart = (mesh: ReturnType<typeof MeshBuilder.CreateBox>, position: Vector3, material: StandardMaterial) => {
    mesh.parent = player;
    mesh.position.copyFrom(position);
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  };
  heroPart(MeshBuilder.CreateBox('hero-torso', { width: 0.48, height: 0.62, depth: 0.3 }, scene), new Vector3(0, 0.08, 0), armor);
  heroPart(MeshBuilder.CreateSphere('hero-head', { diameter: 0.31, segments: 10 }, scene), new Vector3(0, 0.58, 0.015), skin);
  heroPart(MeshBuilder.CreateBox('hero-left-shoulder', { width: 0.28, height: 0.22, depth: 0.34 }, scene), new Vector3(-0.31, 0.29, 0), gold);
  heroPart(MeshBuilder.CreateBox('hero-right-shoulder', { width: 0.28, height: 0.22, depth: 0.34 }, scene), new Vector3(0.31, 0.29, 0), armor);
  heroPart(MeshBuilder.CreateBox('hero-left-leg', { width: 0.19, height: 0.48, depth: 0.23 }, scene), new Vector3(-0.13, -0.43, 0), armor);
  heroPart(MeshBuilder.CreateBox('hero-right-leg', { width: 0.19, height: 0.48, depth: 0.23 }, scene), new Vector3(0.13, -0.43, 0), armor);
  heroPart(MeshBuilder.CreateBox('hero-cloak', { width: 0.55, height: 0.88, depth: 0.075 }, scene), new Vector3(0, -0.04, -0.23), cloth);
  const sword = heroPart(MeshBuilder.CreateBox('hero-sword', { width: 0.075, height: 0.86, depth: 0.055 }, scene), new Vector3(0.43, 0.13, 0.04), steel);
  sword.rotation.z = -0.28;
  const swordHilt = heroPart(MeshBuilder.CreateBox('hero-sword-hilt', { width: 0.28, height: 0.07, depth: 0.09 }, scene), new Vector3(0.43, -0.27, 0.04), gold);
  swordHilt.rotation.z = -0.28;

  camera.lockedTarget = player;

  const setPlayerTile = ({ x, y }: { x: number; y: number }) => {
    const previousX = player.position.x;
    const previousZ = player.position.z;
    const tileX = clampTile(x, gridWidth);
    const tileY = clampTile(y, gridHeight);
    player.position.x = -halfWorldX + (tileX + 0.5) * tileSize;
    player.position.z = -halfWorldZ + (tileY + 0.5) * tileSize;
    const dx = player.position.x - previousX;
    const dz = player.position.z - previousZ;
    if (Math.abs(dx) + Math.abs(dz) > 0.001) player.rotation.y = Math.atan2(dx, dz);
  };
  setPlayerTile(options.initialPlayerTile ?? { x: 32, y: 32 });

  engine.runRenderLoop(() => {
    if (!scene.isDisposed) scene.render();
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
