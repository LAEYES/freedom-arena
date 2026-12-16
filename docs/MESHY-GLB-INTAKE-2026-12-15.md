# Meshy GLB intake — 15 December 2026

This change registers five Meshy exports in the Freedom Arena asset catalog. The binaries remain in the supplied archive until they are copied into the runtime asset directory.

## Import location

Extract the supplied `FreedomArena_Meshy_Assets.zip` and copy the five GLB files to:

```text
web/public/assets/3d/meshy/inbox/
```

Preserve the filenames recorded in `web/public/assets/3d/meshy/manifest.json`. Do not replace existing production assets.

## Integrity and structure

The manifest records the SHA-256, byte size and inspected GLB structure for each source file. Each export contains one scene, one node, one mesh, one material and one embedded image/texture; no animation clips were detected in these five exports.

## Runtime integration policy

The current Babylon.js world renderer already imports GLB assets from `/assets/3d/` and keeps procedural geometry as a fallback. This intake catalog does not automatically attach the five unknown models to live gameplay. First complete binary import, visual classification, scale/origin review and a browser smoke test.

Unknown assets remain non-interactive and non-authoritative. Gameplay collision, harvesting, ownership and persistence must remain in the logical world model.

## Validation checklist

- [ ] Copy all five GLB files to the import location.
- [ ] Verify SHA-256 against the manifest.
- [ ] Run glTF validation.
- [ ] Import each GLB into a Babylon.js test scene.
- [ ] Confirm textures, material appearance, scale and pivot.
- [ ] Classify each model with user approval.
- [ ] Add approved runtime references and test the world renderer.
