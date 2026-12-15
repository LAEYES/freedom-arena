import { Component, Suspense, useMemo, type ErrorInfo, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Center, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { UI_ASSETS, UI_ASSET_META, type UiAssetKey } from "./uiAssets";
import "./uiAssets.css";

class AssetErrorBoundary extends Component<
  { asset: UiAssetKey; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error(`[FreedomArena] GLB load failed for ${this.props.asset}`, error);
  }
  render() {
    return this.state.failed ? <FailureState asset={this.props.asset} /> : this.props.children;
  }
}

function Model({ asset }: { asset: UiAssetKey }) {
  const path = UI_ASSETS[asset];
  return <LoadedModel path={path as string} />;
}

function LoadedModel({ path }: { path: string }) {
  const { scene } = useGLTF(path);
  const clone = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if ("metalness" in material) material.metalness = THREE.MathUtils.clamp(material.metalness, 0, 1);
        if ("roughness" in material) material.roughness = THREE.MathUtils.clamp(material.roughness, 0.12, 1);
      });
    });
    return root;
  }, [scene]);
  return <Center><primitive object={clone} /></Center>;
}

function LoadingState() {
  return <div className="fa-ui-loading" role="status">Chargement du module 3D…</div>;
}

function FailureState({ asset }: { asset: UiAssetKey }) {
  const available = UI_ASSETS[asset] !== null;
  return <div className="fa-ui-fallback" role="status" aria-label={UI_ASSET_META[asset].label}>
    <span>{UI_ASSET_META[asset].label}</span>
    <small>{available ? "GLB non chargé — vérifier le déploiement des ressources" : "Modèle non fourni dans le lot actuel — emplacement réservé"}</small>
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
  if (!UI_ASSETS[asset]) {
    return <div className={`fa-ui-asset ${className}`} style={{ aspectRatio: String(meta.aspect) }}>
      <FailureState asset={asset} />
    </div>;
  }
  return <div className={`fa-ui-asset ${className}`} style={{ aspectRatio: String(meta.aspect) }}>
    <AssetErrorBoundary asset={asset}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 3.6], fov: 34 }}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        frameloop={interactive ? "always" : "demand"}
      >
        <ambientLight intensity={1.35} />
        <directionalLight position={[3, 4, 5]} intensity={2.1} />
        <Suspense fallback={<LoadingState />}>
          <Model asset={asset} />
        </Suspense>
      </Canvas>
    </AssetErrorBoundary>
  </div>;
}

export function FreedomArenaUiShowcase() {
  const panels: UiAssetKey[] = ["frame", "hud", "inventory", "character", "skills", "market", "crest", "map", "quests", "guild"];
  return <section className="fa-ui-showcase" aria-label="Interface Freedom Arena">
    <header>
      <span className="fa-ui-kicker">FREEDOM ARENA / INTERFACE 3D</span>
      <h2>Modules tactiques</h2>
      <p className="fa-ui-description">6 modèles principaux attendus dans le lot validé ; 4 modules restent réservés aux prochains exports.</p>
    </header>
    <div className="fa-ui-grid">
      {panels.map((asset) => <article className={`fa-ui-card fa-ui-card--${asset}`} key={asset}>
        <h3>{UI_ASSET_META[asset].label}</h3>
        <UiAssetPanel asset={asset} />
      </article>)}
    </div>
  </section>;
}
