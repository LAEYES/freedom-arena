# TA — Technical Art & Rendering

**ID :** FA-TA-WF-001 · **Version :** 1.0.0 · **Statut :** à valider

## Mission
Garantir que les choix artistiques sont réalisables, reproductibles et performants dans le moteur et sur les plateformes ciblées.

## Procédure
1. Recenser moteur, versions, pipeline de rendu, formats, plateformes et profils matériels.
2. Établir budgets initiaux mesurables; ne pas inventer de seuils avant profilage.
3. Définir conventions de matériaux, shaders, textures, compression, unités et imports.
4. Prototyper les shaders et vérifier leur comportement en lumière directe/indirecte.
5. Mettre en place LOD0–LOD4 selon bénéfice mesuré, pas par obligation uniforme.
6. Configurer batching/instancing, frustum et occlusion culling, streaming et pooling.
7. Profiler CPU, GPU, mémoire, draw calls, overdraw, chargement et temps de compilation.
8. Comparer scène de référence et scène optimisée sur configurations représentatives.
9. Publier rapports, limites, recommandations et profils de qualité.

## Livrables
Technical Art Spec, material/shader library, presets d'import, budgets, outils de validation, scènes de benchmark, profils et rapports.

## Mesures minimales
FPS moyen et 1% low; frame time CPU/GPU; draw calls; triangles visibles; mémoire textures/meshes; VRAM; overdraw; temps de chargement; taille build. Mesurer à résolution, scène, durée et matériel identiques.

## Critères d'acceptation
Reproductibilité des mesures; absence de régression visuelle non approuvée; imports déterministes; budgets respectés ou dérogation documentée; fallback matériel défini.

## Règle
Aucun chiffre de performance ne devient une garantie sans capture de profilage datée et configuration de test.