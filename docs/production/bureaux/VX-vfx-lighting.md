# VX — VFX, Lighting & Atmosphere

**ID :** FA-VX-WF-001 · **Version :** 1.0.0 · **Statut :** à valider

## Mission
Créer des effets visuels et une atmosphère qui renforcent l'information gameplay : impacts, compétences, statuts, météo, brouillard, cycle jour/nuit, éclairage et ambiance.

## Procédure
1. Définir fonction de l'effet : information, feedback, ambiance ou transition.
2. Établir durée, intensité, portée, priorité visuelle et conditions de déclenchement.
3. Concevoir prototype et vérifier la lecture en situation de combat dense.
4. Définir budgets particules, transparence, lumière dynamique et overdraw.
5. Prévoir pooling, limites simultanées, LOD d'effet et fallback.
6. Synchroniser événements avec gameplay et réseau si nécessaire.
7. Tester sur fonds clairs/sombres, météo, jour/nuit et plusieurs distances.
8. Mesurer coûts GPU et vérifier qu'aucun effet ne masque télégraphes ou HUD.
9. Valider DA et QA.

## Livrables
VFX brief, bibliothèque d'effets, paramètres, matériaux, courbes, déclencheurs, presets qualité et captures de test.

## Critères d'acceptation
Signal immédiatement compréhensible; absence de confusion entre allié/ennemi/statut; durée cohérente; performance mesurée; intensité réglable; aucun masquage des informations critiques.