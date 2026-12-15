# Freedom Arena — Sci-fi Fantasy Premium v2

## Statut
Direction validée. Branche de travail issue de la PR #53. Aucun déploiement ni changement de données n'est inclus.

## Intention artistique
MMORPG science-fantasy premium : citadelles-frontières monumentales, technologies anciennes, cristaux énergétiques, marchés vivants et factions immédiatement identifiables. Le monde reste le sujet principal ; l'interface encadre l'action.

## Palette et matières
- Graphite profond et acier bleui pour les fonds.
- Bronze/champagne pour les cadres et éléments de prestige.
- Cyan énergétique pour interactions, portails et synchronisation.
- Or pour ressources rares et artefacts ; violet pour événements exceptionnels.
- Rouge corail réservé aux dégâts et alertes.
- Matières : métal brossé, pierre volcanique, verre fumé, céramique technique, cristaux translucides.
- Contraste lumineux chaud/froid entre environnement et technologie.

## Maquette fonctionnelle
1. Barre supérieure : identité, Monde, Carte, Factions, Économie, Métiers, Social, état de session.
2. Rail gauche : personnage, inventaire, compétences, métiers, marché, factions, paramètres.
3. Zone centrale : viewport Babylon.js, POI, PNJ, waypoint et événements.
4. Panneau droit : minimap, missions actives et événement mondial.
5. Barre basse : chat, compétences rapides, consommables et ressources.
6. Pied technique : latence, région, version et état réseau.

La maquette image associée est une référence de composition, pas une capture du jeu. Les valeurs d'exemple ne sont pas des données réelles.

## Contraintes techniques non négociables
- React et Babylon.js conservés.
- Grille logique 60×40, coordonnées, pathfinding et gameplay inchangés.
- CSS v2 additive ; aucune dépendance UI nouvelle.
- Aucun changement des sauvegardes, API, économie serveur ou schéma SQL.
- Fallback procédural obligatoire en cas d'échec GLB.
- Pas de ray tracing.

## Responsive et accessibilité
- Desktop : scène centrale dominante, panneaux latéraux compacts.
- Mobile/tablette : reflow en colonne, pas de débordement horizontal.
- Cibles tactiles ≥44 px si possible, focus clavier visible.
- Respect de prefers-reduced-motion et contraste lisible.
- Les effets lumineux ne doivent pas masquer les informations.

## Pipeline 3D
GLB optimisés, échelle et pivots documentés, LOD, instancing, collisions séparées des meshes visuels, textures adaptées aux GPU mobiles et fallback procédural.

## Validation avant fusion
- [ ] Build et tests CI.
- [ ] Captures 320, 390, 768 et 1440 px.
- [ ] Clavier, focus, contraste et reduced motion.
- [ ] Babylon viewport et fallback GLB.
- [ ] FPS/mémoire sur GPU mobile.
- [ ] Non-régression gameplay, sauvegardes et réseau.
- [ ] Revue humaine des captures.

Pas de migration DB, de déploiement Hostinger ni de modification des règles de combat/économie dans cette tranche.


## Direction artistique — Manga occidental

La couche graphique adopte un vocabulaire de bande dessinée d'action occidentale appliqué à la science-fantasy :
- Encrage : contours sombres francs, séparations nettes entre plans et silhouettes lisibles à petite taille.
- Rendu : cel-shading en aplats, ombres découpées et reflets ciblés plutôt que dégradés photoréalistes.
- Impression : trames de points et textures de papier très discrètes, réservées aux panneaux et aux cartes.
- Composition : cadres plus anguleux, accents diagonaux, hiérarchie typographique forte et effets de vitesse ponctuels.
- Couleurs : graphite et bleu acier comme base ; crème parchemin pour les contrastes ; rouge corail pour l'action et le danger ; cyan énergétique et or pour les états technologiques et rares.
- Personnages et créatures : anatomie stylisée, expressions faciales lisibles, poses dynamiques, accessoires à silhouettes distinctives.
- Environnements : volumes 3D stylisés avec contours visuels maîtrisés, matériaux simplifiés et éclairage en grandes masses.

La direction est originale et ne reproduit ni personnage, ni logo, ni signature graphique d'une franchise existante. Les textures et trames doivent rester légères pour préserver les performances mobiles et la lisibilité des informations.


## Orientation retenue — Fantasy asiatique xianxia

La direction retenue est une fantasy asiatique originale, rendue dans un langage manga occidental :
- Architecture : pagodes monumentales, temples suspendus, ponts de pierre, jardins de montagne, cités impériales et sanctuaires célestes.
- Paysages : montagnes noyées dans les nuages, forêts de bambous, vallées sacrées, lacs de jade et régions spirituelles.
- Créatures : dragons célestes, esprits-renards, gardiens de pierre, démons anciens et créatures élémentaires.
- Personnages : silhouettes martiales, vêtements en couches, manteaux et armures lamellaires stylisés, armes rituelles et accessoires de clan.
- Magie : qi, sceaux, talismans, cercles d'énergie, calligraphie lumineuse et reliques.
- Palette : jade et vert céladon, rouge vermillon, or impérial, ivoire soyeux, bleu nuit et charbon.
- Rendu : encrage franc, cel-shading, ombres graphiques, trames légères et compositions dynamiques de bande dessinée.

Les références culturelles sont traitées comme une inspiration générale et recomposées dans un univers original. Aucun symbole religieux ou historique sensible n'est utilisé comme simple décoration. Cette orientation ne modifie ni les règles de jeu, ni les coordonnées, ni les données persistées.
