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

The current Babylon.js world renderer already imports GLB assets from `/assets/3d/` and keeps procedural geometry as a fallback. The five files are present in the repository, but this intake catalog does not automatically attach the unknown models to live gameplay. First complete SHA-256 verification, glTF validation, visual classification, scale/origin review and a browser smoke test.

Unknown assets remain non-interactive and non-authoritative. Gameplay collision, harvesting, ownership and persistence must remain in the logical world model.

## Validation checklist

- [x] Upload all five GLB files to `web/public/assets/3d/meshy/`.
- [ ] Verify SHA-256 against the manifest in CI or locally.
- [ ] Run glTF validation.
- [ ] Import each GLB into a Babylon.js test scene.
- [ ] Confirm textures, material appearance, scale and pivot.
- [ ] Classify each model with user approval.
- [ ] Add approved runtime references and test the world renderer.
