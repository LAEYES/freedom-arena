import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Center, Environment, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { UI_ASSETS, UI_ASSET_META, type UiAssetKey } from "./uiAssets";
import "./uiAssets.css";

function Model({ asset }: { asset: UiAssetKey }) {
  const { scene } = useGLTF(UI_ASSETS[asset]);
  const clone = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if ("metalness" in material) material.metalness = Math.min(1, Math.max(0, material.metalness));
          if ("roughness" in material) material.roughness = Math.min(1, Math.max(0.12, material.roughness));
        });
      }
    });
    return root;
  }, [scene]);
  return <Center><primitive object={clone} /></Center>;
}

function LoadingState() {
  return <div className="fa-ui-loading" role="status">Chargement du module 3D…</div>;
}

function FailureState({ asset }: { asset: UiAssetKey }) {
  return <div className="fa-ui-fallback" role="img" aria-label={UI_ASSET_META[asset].label}>
    <span>{UI_ASSET_META[asset].label}</span>
    <small>Modèle 3D indisponible — interface de secours active</small>
  </div>;
}

export function UiAssetPanel({
  asset,
  className = "",
  interactive = false,
}: {
  asset: UiAssetKey;
  className?: string;
  interactive?: boolean;
}) {
  const meta = UI_ASSET_META[asset];
  return <div className={`fa-ui-asset ${className}`} style={{ aspectRatio: String(meta.aspect) }}>
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 3.6], fov: 34 }}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      frameloop={interactive ? "always" : "demand"}
      aria-label={meta.label}
    >
      <ambientLight intensity={1.35} />
      <directionalLight position={[3, 4, 5]} intensity={2.1} />
      <Suspense fallback={null}>
        <Environment preset="city" />
        <Model asset={asset} />
      </Suspense>
    </Canvas>
    <Suspense fallback={<LoadingState />}><AssetLoadGuard asset={asset} /></Suspense>
  </div>;
}

function AssetLoadGuard({ asset }: { asset: UiAssetKey }) {
  const gltf = useGLTF(UI_ASSETS[asset]);
  return gltf.scene ? null : <FailureState asset={asset} />;
}

export function FreedomArenaUiShowcase() {
  const panels: UiAssetKey[] = ["hud", "inventory", "character", "skills", "map", "quests", "market", "guild"];
  return <section className="fa-ui-showcase" aria-label="Interface Freedom Arena">
    <header><span className="fa-ui-kicker">FREEDOM ARENA / INTERFACE 3D</span><h2>Modules tactiques</h2></header>
    <div className="fa-ui-grid">
      {panels.map((asset) => <article className={`fa-ui-card fa-ui-card--${asset}`} key={asset}>
        <h3>{UI_ASSET_META[asset].label}</h3>
        <UiAssetPanel asset={asset} />
      </article>)}
    </div>
  </section>;
}

for (const asset of Object.keys(UI_ASSETS) as UiAssetKey[]) {
  useGLTF.preload(UI_ASSETS[asset]);
}
