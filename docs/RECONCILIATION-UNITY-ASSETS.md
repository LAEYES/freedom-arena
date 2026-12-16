# Freedom Arena — réconciliation Unity

Source: `LAEYES/mmo`, branche `feature/rpgqg-mmo-gameplay`.

## Intégré dans cette branche
- Six modèles OBJ : piliers dimensionnels, cristal d'énergie, caisse industrielle, couverture métallique, anneau de portail et console technique.
- Sept composants SVG : bouton, barre de vie, emplacement d'inventaire, minimap, notification, panneau et barre d'expérience.
- Catalogue des catégories de tuiles Unity (grille logique 1 unité, 32 pixels par unité).
- Principes de conception inclusive comme référence de conception.

Les fichiers sont importés sans conversion ni modification de contenu. Leur présence dans Git ne signifie pas que les modèles sont déjà importés/configurés dans une scène Unity ni que les SVG sont raccordés à l'interface web.

## Éléments volontairement non raccordés
Les scripts C# `RPGQGMMO` restent isolés de la runtime active. Le prototype source utilise notamment `PlayerPrefs` pour l'XP, l'inventaire et l'état de joueur, tandis que Freedom Arena construit une autorité serveur D1. Les scripts contiennent également un bootstrap qui peut générer une arène prototype automatiquement. Ils nécessitent une adaptation explicite vers les API autoritaires, un contrôle des collisions/scènes et une validation Unity avant raccordement.

L'archive `UnityMMOProject.zip` et la branche historique ne sont pas supprimées. La scène `SpaceOutpost.unity` n'est pas remplacée ni supprimée.

## Validation
- Contrôle de provenance : chemins et fichiers comparés à la branche source.
- Contrôle de contenu : import brut, sans réécriture des assets.
- À effectuer dans Unity : import OBJ, vérification des échelles/orientations/matériaux, import SVG, assignation du catalogue et test de scène.
- À effectuer côté web : tests visuels, accessibilité et intégration des icônes dans le système de composants.
