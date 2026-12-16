# Meshy GLB intake — 15 December 2026

This change registers five Meshy exports in the Freedom Arena asset catalog. The five GLB binaries have since been uploaded to the repository.

## Import location

The files are stored at:

```text
web/public/assets/3d/meshy/
```

The manifest paths are relative to `web/public/assets/3d/` and point to `meshy/meshy_001_...` through `meshy/meshy_005_...`. Preserve the filenames and binary contents.

## Integrity and structure

The manifest records the SHA-256, byte size and inspected GLB structure for each source file. Each export contains one scene, one node, one mesh, one material and one embedded image/texture; no animation clips were detected in these five exports.

## Runtime integration policy

The Babylon.js world renderer does not yet attach these five GLB assets to live gameplay. Earlier placeholder paths (`buildings/frontier-command-hub.glb` and `resources/eclipse-crystal-node.glb`) did not match the catalog and have been removed. The renderer keeps procedural geometry as a fallback. First complete SHA-256 verification, glTF validation, visual classification, scale/origin review and a browser smoke test; only then add explicit manifest-backed runtime references.

Unknown assets remain non-interactive and non-authoritative. Gameplay collision, harvesting, ownership and persistence must remain in the logical world model.

## Validation checklist

- [x] Upload all five GLB files to `web/public/assets/3d/meshy/`.
- [ ] Verify SHA-256 against the manifest in CI or locally.
- [ ] Run glTF validation.
- [ ] Import each GLB into an isolated Babylon.js asset-preview scene.
- [ ] Confirm textures, material appearance, scale and pivot.
- [ ] Classify each model visually before assigning a production role.
- [ ] Add approved runtime references and test the world renderer.
