# Freedom Arena — 3D UI assets

Place the ten exported Meshy GLB files in this directory using these exact filenames:

- fa-ui-frame-001.glb
- fa-ui-crest-001.glb
- fa-ui-hud-001.glb
- fa-ui-inv-001.glb
- fa-ui-char-001.glb
- fa-ui-skill-001.glb
- fa-ui-market-001.glb
- fa-ui-guild-001.glb
- fa-ui-map-001.glb
- fa-ui-quest-001.glb

The React Three Fiber registry in `web/src/uiAssets.ts` expects these paths.
The corresponding Meshy tasks were exported in GLB with PBR texturing enabled.
Do not commit temporary signed Meshy URLs: they expire. Commit the downloaded binary GLB files here after retrieval.

Current integration state: component scaffolding and asset registry committed; GLB binaries must still be transferred into this directory before the models can render in the deployed app.
