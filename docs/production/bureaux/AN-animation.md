# AN — Animation & Motion

**ID :** FA-AN-WF-001 · **Version :** 1.0.0 · **Statut :** à valider

## Mission
Définir locomotion, idle, interactions, combat, réactions, transitions, emotes, animations de créatures et motion UI.

## Procédure
1. Recevoir fiche personnage/objet, états gameplay, vitesse, direction et contraintes réseau.
2. Définir liste d'états et graphe de transitions avec conditions d'entrée/sortie.
3. Établir conventions de rig, unités, root motion/in-place et événements d'animation.
4. Produire blocking, timing et poses clés; valider lisibilité et anticipation.
5. Ajouter cycles, transitions, additive layers et retargeting si applicable.
6. Vérifier pieds, contacts, collisions, alignement arme/socket et interruptions gameplay.
7. Connecter au contrôleur d'animation; définir réplication/autorité des événements si multijoueur.
8. Tester blend, latence, interruptions, framerate variable et transitions de réseau.
9. Optimiser nombre d'os, mises à jour, culling et compression.

## Livrables
Animation list, state machine, rig spec, clips, événements, blend trees, retarget profiles et rapport de tests.

## Critères d'acceptation
Pas de pop majeur; transitions déterministes; animation ne bloque pas une action prioritaire; contacts et sockets cohérents; coûts mesurés; synchronisation multijoueur vérifiée si applicable.