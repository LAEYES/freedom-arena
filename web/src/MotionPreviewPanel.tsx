import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  Scene,
  Vector3,
} from '@babylonjs/core';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';

type PreviewStatus = 'idle' | 'loading' | 'playing' | 'error';

function splitMeshyAssetUrl(value: string): { rootUrl: string; filename: string } {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.hostname !== 'assets.meshy.ai' || url.username || url.password) {
    throw new Error('URL refusée : utiliser une URL HTTPS signée provenant de assets.meshy.ai.');
  }
  const slash = url.href.lastIndexOf('/');
  if (slash < url.origin.length) throw new Error('URL de clip invalide.');
  return { rootUrl: url.href.slice(0, slash + 1), filename: url.href.slice(slash + 1) };
}

/**
 * Preview a completed Video-to-Motion GLB clip in Babylon.js.
 * No Meshy credentials or task-creation calls are exposed to the browser.
 */
export function MotionPreviewPanel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const cameraRef = useRef<ArcRotateCamera | null>(null);
  const [assetUrl, setAssetUrl] = useState('');
  const [status, setStatus] = useState<PreviewStatus>('idle');
  const [message, setMessage] = useState('Collez une URL GLB signée d’une tâche Video-to-Motion terminée.');
  const [durationMs, setDurationMs] = useState<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, adaptToDeviceRatio: true });
    const scene = new Scene(engine);
    scene.clearColor = new Color4(0.025, 0.04, 0.075, 1);
    const camera = new ArcRotateCamera('motion-preview-camera', -Math.PI / 2, Math.PI / 2.7, 4, Vector3.Zero(), scene);
    camera.lowerRadiusLimit = 0.5;
    camera.upperRadiusLimit = 30;
    camera.attachControl(canvas, true);
    const light = new HemisphericLight('motion-preview-light', new Vector3(0, 1, 0), scene);
    light.intensity = 1.1;
    sceneRef.current = scene;
    cameraRef.current = camera;
    engine.runRenderLoop(() => { if (!scene.isDisposed) scene.render(); });
    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      camera.detachControl();
      scene.dispose();
      engine.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
    };
  }, []);

  const loadClip = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!scene || !camera) return;
    setStatus('loading');
    setMessage('Chargement du clip GLB…');
    setDurationMs(null);
    scene.animationGroups.slice().forEach(group => group.dispose());
    scene.meshes.slice().forEach(mesh => mesh.dispose(false, true));
    try {
      const { rootUrl, filename } = splitMeshyAssetUrl(assetUrl.trim());
      const imported = await SceneLoader.ImportMeshAsync('', rootUrl, filename, scene);
      const groups = imported.animationGroups;
      if (groups.length === 0) {
        imported.meshes.forEach(mesh => mesh.dispose(false, true));
        throw new Error('Le GLB ne contient aucun groupe d’animation exploitable.');
      }
      const bounds = imported.meshes
        .filter(mesh => mesh.getTotalVertices() > 0)
        .map(mesh => mesh.getBoundingInfo().boundingBox);
      if (bounds.length > 0) {
        const min = bounds.reduce((v, box) => Vector3.Minimize(v, box.minimumWorld), bounds[0].minimumWorld.clone());
        const max = bounds.reduce((v, box) => Vector3.Maximize(v, box.maximumWorld), bounds[0].maximumWorld.clone());
        const center = min.add(max).scale(0.5);
        camera.setTarget(center);
        camera.radius = Math.max(2, Vector3.Distance(min, max) * 1.5);
      }
      groups.forEach(group => group.start(true));
      const frames = groups.reduce((max, group) => Math.max(max, group.to), 0);
      setDurationMs(frames > 0 ? Math.round((frames / 30) * 1000) : null);
      setStatus('playing');
      setMessage(groups.length + ' groupe(s) d’animation chargé(s) et en lecture.');
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Échec du chargement du clip.');
    }
  };

  return <section className="panel motion-preview-panel">
    <div><span className="eyebrow">MOTION PIPELINE · BABYLON.JS</span><h2>Atelier de prévisualisation des mouvements</h2>
      <p>Lecture locale d’un clip GLB Video-to-Motion ou d’une animation Meshy retargetée. Aucun appel de génération et aucun crédit Meshy consommé.</p>
    </div>
    <form className="motion-preview-form" onSubmit={loadClip}>
      <label htmlFor="motion-preview-url">URL signée du clip GLB Meshy</label>
      <input id="motion-preview-url" type="url" inputMode="url" autoComplete="off" placeholder="https://assets.meshy.ai/…" value={assetUrl} onChange={event => setAssetUrl(event.target.value)} />
      <button type="submit" disabled={!assetUrl.trim() || status === 'loading'}>{status === 'loading' ? 'Chargement…' : 'Charger et lire le mouvement'}</button>
    </form>
    <canvas ref={canvasRef} className="motion-preview-canvas" aria-label="Prévisualisation 3D du mouvement généré" />
    <div className="motion-preview-status" role="status" aria-live="polite">
      <span className={'motion-preview-indicator ' + status} />
      <span>{message}</span>
      {durationMs !== null && <small>{(durationMs / 1000).toFixed(2)} s · 30 FPS estimés</small>}
    </div>
    <p className="motion-preview-note">Text-to-Motion en mode swift fournit un fichier BVH. Pour l’appliquer au héros ou à l’ennemi, transmettre son task_id à l’API Animations Meshy avec le rig_task_id du personnage ; prévisualiser ensuite le GLB d’animation retourné. Le BVH brut n’est pas chargé directement par ce lecteur.</p>
  </section>;
}
