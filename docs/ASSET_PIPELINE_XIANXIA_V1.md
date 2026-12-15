# Freedom Arena — Meshy v2 Xianxia Asset Pipeline v1

## Objectif
Constituer un système cohérent de composants 3D avant l'ergonomisation générale : UI, héros, ennemis, POI et artefacts/cartes. Référence artistique : fantasy asiatique Xianxia, rendu manga occidental en cel-shading et encrage graphique.

## Prototypes générés
Cinq références conceptuelles et cinq maillages texturés ont été produits dans Meshy v2. Les deux personnages ont passé le contrôle de riggabilité et ont été riggés sur squelette Mixamo biped.

| Famille | Prototype | Géométrie | État |
|---|---|---|---|
| UI | Kit de cadres, plaques et éléments de commande jade/laiton | Meshy T3 Preview, triangles, cible 12k faces | Généré |
| Héros | Cultivateur à l'épée, jade/ivoire/vermillon | Meshy T2.5, 18k faces, T-pose | Généré + riggé |
| Ennemi | Sentinelle corrompue du temple | Meshy T2.5, 18k faces, T-pose | Généré + riggé |
| POI | Porte du sanctuaire montagnard | Meshy T3 Preview, triangles, cible 12k faces | Généré |
| Artefact / carte | Sceau du dragon de jade | Meshy T3 Preview, triangles, cible 12k faces | Généré |

## Identifiants Meshy
Les identifiants de tâches, modèles, références et rigging sont consignés dans `ASSET_MANIFEST_XIANXIA_V1.json`. Les URLs de téléchargement ne sont pas stockées car elles expirent ; demander de nouveaux liens à Meshy avec les task IDs.

## Architecture ergonomique cible
- UI : pièces modulaires séparées (cadre, plaque, icône, socle, décor), jamais un seul mesh monolithique pour l'ensemble du HUD.
- Héros : mesh visuel séparé du squelette, des sockets d'armes, des accessoires et des effets de Qi.
- Ennemi : base humanoïde riggée, variantes d'armure/masque/couleur, sockets d'armes et effets d'aura séparés.
- POI : kit modulaire (socle, piliers, toiture, lanternes, enseigne, VFX), LOD et collision simplifiée.
- Artefacts/cartes : artefact 3D comme objet maître, cadre de carte séparé, niveaux de rareté appliqués par matériaux et ornements.
- Référentiel commun : pivot/orientation documentés, unités métriques, noms stables, matériaux PBR cohérents, versions et fallback procédural.

## Contrats d'intégration Freedom Arena
- Export prioritaire GLB ; conserver les sources FBX pour les personnages riggés.
- Babylon.js reste le runtime 3D.
- La grille logique 60×40, le pathfinding et les coordonnées gameplay restent inchangés.
- Séparer collisions, meshes visuels, sockets et effets.
- Chargement asynchrone, cache, LOD, compression textures et fallback procédural.
- Ne pas remplacer les assets de production avant revue visuelle, test mobile et validation humaine.

## Validation encore requise
1. Inspecter chaque GLB dans Babylon.js et vérifier orientation, échelle, pivots, matériaux et textures.
2. Tester les rigs et les animations walk/run ; vérifier poids, déformations, mains, armes et clipping.
3. Décomposer le kit UI en éléments réellement indépendants ; le modèle généré actuellement est un prototype de groupe.
4. Décomposer le POI en modules architecturaux et créer les collisions simplifiées.
5. Construire le cadre de carte indépendamment de l'artefact 3D et définir les raretés.
6. Mesurer draw calls, mémoire GPU, poids des fichiers et FPS sur Android.
7. Capturer les vues 320/390/768/1440 px et valider l'ergonomie avant intégration au jeu.

**Statut :** prototypes Meshy générés ; intégration dans le dépôt et validation runtime non réalisées dans cette tranche.
