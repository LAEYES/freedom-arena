# FREEDOM ARENA — Bureaux de production artistique

**Référentiel :** FA-PROD-OFFICES-001  
**Version :** 1.0.0  
**Statut :** proposition opérationnelle versionnée — validation humaine requise  
**Périmètre :** direction artistique, game design visuel, 2D/3D, technical art, UI/UX, intégration et assurance qualité.

## 1. Objet

Organiser la production visuelle en bureaux spécialisés, avec des responsabilités, entrées, sorties, critères de passage et preuves de validation explicites. Les bureaux sont des unités fonctionnelles de travail, pas des équipes humaines déjà constituées. Une même personne peut tenir plusieurs rôles.

## 2. Organisation

| Code | Bureau | Responsabilité principale |
|---|---|---|
| DA | Direction artistique & gouvernance | Vision, Art Bible, arbitrages, cohérence |
| WD | World & Environment Design | Monde, biomes, villes, donjons, niveaux |
| CD | Character & Creature Design | Personnages, créatures, équipements |
| OA | Objects, Props & Architecture | Objets, armes, bâtiments, ressources |
| TA | Technical Art & Rendering | Pipeline, shaders, matériaux, LOD, performance |
| UX | UI/UX & Interface | HUD, menus, inventaire, carte, accessibilité |
| VX | VFX, Lighting & Atmosphere | Effets, éclairage, météo, ambiance |
| AN | Animation & Motion | Rigging, locomotion, combat, transitions |
| QA | Art QA & Integration | Contrôles, intégration, régressions, preuves |

## 3. Flux transverse

`DEMANDE → TRIAGE → BRIEF → CONCEPTION → PROTOTYPE → PRODUCTION → INTÉGRATION → QA → ACCEPTATION → ARCHIVAGE`

Chaque lot possède un identifiant unique, un responsable fonctionnel, une priorité P0–P3, des dépendances, un état, une version et des critères d'acceptation testables.

## 4. États normalisés

- `PROPOSED` : demande enregistrée, non approuvée.
- `READY` : brief et dépendances suffisamment définis.
- `IN_PROGRESS` : production en cours.
- `REVIEW` : contrôle par un autre bureau.
- `INTEGRATED` : présent dans une branche ou un build identifié.
- `VERIFIED` : tests exécutés et preuves enregistrées.
- `ACCEPTED` : validation humaine explicite.
- `BLOCKED` : dépendance ou défaut bloquant documenté.
- `DEPRECATED` : remplacé, conservé pour traçabilité.

Un changement de statut doit être justifié. `INTEGRATED`, `VERIFIED` et `ACCEPTED` ne sont jamais interchangeables.

## 5. Priorités

- **P0** : défaut critique, blocage de build, sécurité, lisibilité gameplay ou régression majeure.
- **P1** : fonctionnalité nécessaire au prochain incrément jouable.
- **P2** : amélioration visuelle ou ergonomique importante.
- **P3** : polish, variantes et détails non bloquants.

## 6. Identifiants et nomenclature

Format de lot : `FA-[BUREAU]-[DOMAINE]-[NNN]`  
Exemples : `FA-WD-BIOME-001`, `FA-TA-LOD-001`, `FA-UX-HUD-001`.

Format d'asset : `FA_[TYPE]_[NOM]_[VARIANTE]_vMAJEUR.MINEUR.PATCH`.

Types recommandés : `ENV`, `CHR`, `PRP`, `MAT`, `TEX`, `VFX`, `ANIM`, `UI`, `SFX`.

Chaque fiche d'asset doit contenir : ID, nom, bureau, version, auteur/responsable, source, licence/provenance, format, dimensions, échelle, pivot, unités, dépendances, budget technique, statut, emplacement, commit et captures/tests si disponibles.

## 7. Règles de validation

1. Le bureau demandeur décrit l'usage gameplay et le contexte d'affichage.
2. Le bureau producteur documente les contraintes et les compromis.
3. Le bureau TA vérifie la faisabilité moteur et les coûts.
4. Le bureau QA vérifie le comportement dans le build cible.
5. La direction artistique vérifie la cohérence visuelle.
6. Le responsable produit désigné valide les décisions structurantes.

Aucune validation ne peut être déduite d'une simple création de document ou d'un commit.

## 8. Documents de workflow

- [DA — Direction artistique](./DA-direction-artistique.md)
- [WD — World & Environment](./WD-world-environment.md)
- [CD — Character & Creature](./CD-character-creature.md)
- [OA — Objects & Architecture](./OA-objects-architecture.md)
- [TA — Technical Art & Rendering](./TA-technical-art-rendering.md)
- [UX — UI/UX](./UX-ui-ux.md)
- [VX — VFX & Lighting](./VX-vfx-lighting.md)
- [AN — Animation](./AN-animation.md)
- [QA — Art QA & Integration](./QA-art-integration.md)

## 9. Cadence de pilotage

- Triage des demandes : à chaque nouvelle demande ou lot.
- Revue inter-bureaux : avant toute intégration importante.
- Revue de build : à chaque candidat de livraison.
- Audit de cohérence : à chaque jalon majeur.
- Rapport : lots terminés, bloqués, risques, métriques, décisions en attente.


## 11. Bureaux métiers complémentaires

| Code | Bureau | Responsabilité principale |
|---|---|---|
| GD | Game Design | Mécaniques, règles, combat, progression |
| LD | Level Design | Parcours, niveaux, rencontres, arènes |
| WB | World Building & Narrative | Lore, factions, chronologie, quêtes |
| AU | Audio Design | Musique, SFX, voix, mixage, spatialisation |
| EC | Economy Design | Ressources, marché, crafting, équilibre économique |
| MP | Multiplayer & Online Systems | Coopération, PvP, matchmaking, réseau |
| LO | Live Operations | Saisons, événements, exploitation et suivi |
| BR | Build, Release & Delivery | CI, builds, tests, déploiement, rollback |

## 12. Workflows métiers

- [GD — Game Design](./GD-game-design.md)
- [LD — Level Design](./LD-level-design.md)
- [WB — World Building & Narrative](./WB-world-building.md)
- [AU — Audio Design](./AU-audio-design.md)
- [EC — Economy Design](./EC-economy-design.md)
- [MP — Multiplayer & Online Systems](./MP-multiplayer-design.md)
- [LO — Live Operations](./LO-live-operations.md)
- [BR — Build, Release & Delivery](./BR-build-release.md)

## 13. Gouvernance inter-bureaux

- GD définit les règles; LD les transforme en espaces et situations jouables.
- WB fournit le canon narratif; WD et LD le matérialisent dans le monde.
- AU synchronise les événements sonores avec gameplay, animation et interface.
- EC travaille avec GD et MP pour garantir la cohérence des échanges et des règles serveur.
- MP spécifie les contrats en ligne avec les équipes backend et sécurité.
- LO planifie les opérations à partir de fonctionnalités réellement livrées et vérifiées.
- BR est responsable de la chaîne de livraison, sans se substituer à QA ni à la validation produit.

Chaque bureau reste une fonction de responsabilité. Cette organisation documentaire ne présume ni de l'existence d'une équipe salariée ni de l'autonomie d'agents logiciels.

## 14. Limites initiales

Ce référentiel crée le cadre de travail et les procédures. Il ne crée pas automatiquement des employés, des agents autonomes, des assets 3D, ni une intégration dans le moteur. Les capacités réelles doivent être démontrées par des commits, builds, captures et résultats de tests.

## 15. Centre de pilotage de production

Le [FA-PRODUCTION-HUB-001](../hub/README.md) définit les registres transverses, les dépendances, les contrôles qualité, les niveaux de preuve et les modèles de reporting. Il s'agit actuellement d'une spécification documentaire versionnée, pas encore d'une application ou d'un tableau de bord automatisé.
