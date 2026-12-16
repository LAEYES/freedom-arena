# FREEDOM ARENA

> **Jeu de rôle tactique multijoueur — monde ouvert, combat hybride et économie pilotée par les joueurs.**

[![Dépôt GitHub](https://img.shields.io/badge/GitHub-LAEYES%2Ffreedom--arena-181717?logo=github)](https://github.com/LAEYES/freedom-arena)
[![Statut](https://img.shields.io/badge/statut-développement%20actif-orange)](https://github.com/LAEYES/freedom-arena)
[![Langue](https://img.shields.io/badge/langue-fran%C3%A7ais-blue)](#documentation)
[![Licence](https://img.shields.io/badge/licence-%C3%A0%20d%C3%A9finir-lightgrey)](#licence)

Freedom Arena est un projet de jeu vidéo orienté exploration, stratégie, progression et interactions multijoueurs. Son ambition est de réunir un monde persistant explorable, des affrontements tactiques lisibles, une économie dans laquelle les joueurs ont un rôle actif et une présentation visuelle 3D isométrique stylisée reposant sur une logique de grille 2D.

Ce README constitue le document d'entrée du dépôt : vision produit, principes de conception, architecture cible, organisation technique, règles de contribution, qualité, sécurité et feuille de route. Il distingue volontairement les **orientations validées**, les **éléments techniques identifiés dans le projet** et les **fonctionnalités restant à implémenter ou à vérifier**. Une orientation de conception ne doit pas être interprétée comme une fonctionnalité déjà livrée.

---

## Sommaire

- [1. Vision du projet](#1-vision-du-projet)
- [2. Piliers de conception](#2-piliers-de-conception)
- [3. Direction artistique et rendu](#3-direction-artistique-et-rendu)
- [4. Monde et exploration](#4-monde-et-exploration)
- [5. Combat et systèmes tactiques](#5-combat-et-systèmes-tactiques)
- [6. Progression et économie](#6-progression-et-économie)
- [7. Architecture technique](#7-architecture-technique)
- [8. Organisation du code](#8-organisation-du-code)
- [9. Données et services](#9-données-et-services)
- [10. Installation et démarrage](#10-installation-et-démarrage)
- [11. Configuration](#11-configuration)
- [12. Développement et qualité](#12-développement-et-qualité)
- [13. Sécurité](#13-sécurité)
- [14. Performance et optimisation](#14-performance-et-optimisation)
- [15. Tests et validation](#15-tests-et-validation)
- [16. Feuille de route](#16-feuille-de-route)
- [17. Gestion Git et versions](#17-gestion-git-et-versions)
- [18. Contribution](#18-contribution)
- [19. Documentation](#19-documentation)
- [20. État du projet et limites connues](#20-état-du-projet-et-limites-connues)
- [21. Licence et propriété intellectuelle](#21-licence-et-propriété-intellectuelle)

---

## 1. Vision du projet

### 1.1 Objectif

Construire un univers de jeu cohérent et extensible dans lequel les joueurs peuvent :

- explorer un monde ouvert composé de régions, villes, lieux d'intérêt et zones dangereuses ;
- créer, personnaliser et faire progresser un personnage ;
- préparer des affrontements en tenant compte du terrain, des unités et des ressources ;
- participer à des combats tactiques et à des rencontres contre des boss ;
- collecter, fabriquer, échanger et valoriser des ressources ;
- contribuer à une économie largement animée par les joueurs ;
- évoluer individuellement ou collectivement dans un monde partagé.

### 1.2 Identité du jeu

| Dimension | Orientation retenue |
|---|---|
| Genre | RPG tactique multijoueur |
| Monde | Monde ouvert |
| Combat | Hybride : tactique et dynamique |
| Économie | Pilotée par les joueurs |
| Progression | Mixte : individuelle et collective |
| Présentation | 3D isométrique stylisée |
| Caméra | Hybride |
| Priorité de conception 3D | Monde et lisibilité de l'environnement |
| Logique spatiale | Grille 2D, rendu visuel 3D |

Ces choix constituent la base de conception. Les règles détaillées, valeurs d'équilibrage et comportements finaux doivent être formalisés dans des spécifications versionnées.

### 1.3 Principes directeurs

1. **Lisibilité avant surcharge visuelle** : les informations utiles au jeu restent immédiatement compréhensibles.
2. **Cohérence des systèmes** : déplacement, combat, inventaire, économie et progression partagent des règles de données compatibles.
3. **Modularité** : chaque système doit pouvoir évoluer sans imposer une réécriture générale.
4. **Équité** : les règles de combat et d'économie doivent être explicables, testables et contrôlables.
5. **Performance** : le monde doit être chargé et rendu progressivement, sans charger inutilement les ressources.
6. **Sécurité** : aucune donnée secrète ni autorité de jeu critique ne doit être confiée au client.
7. **Traçabilité** : les changements importants sont documentés, testés et associés à une version.

---

## 2. Piliers de conception

### Exploration

L'exploration doit récompenser l'observation, la découverte et la préparation. Le monde est organisé en zones reliées entre elles, avec des points d'intérêt, des ressources, des événements et des dangers.

### Tactique

Le système tactique doit rendre les décisions significatives : position, portée, ligne de vue, terrain, capacités, temps d'action et coopération.

### Personnalisation

Le personnage doit pouvoir évoluer par ses équipements, ses compétences, ses choix et ses spécialisations. Les possibilités définitives dépendront des systèmes effectivement implémentés et équilibrés.

### Économie des joueurs

Les ressources, échanges, productions et services doivent former une boucle économique compréhensible. Les transactions importantes doivent être validées côté serveur et historisées.

### Monde partagé

Les interactions multijoueurs nécessitent des règles explicites de synchronisation, de propriété des données, de résolution des conflits et de reconnexion.

---

## 3. Direction artistique et rendu

### 3.1 Direction validée

- Style : **stylized**.
- Caméra : **hybrid**.
- Priorité : **world**.
- Grille logique de référence : **64 × 64 unités de grille par tuile**, à confirmer selon le système de coordonnées réellement utilisé.
- Présentation : environnement 3D isométrique, avec logique de déplacement et de collision séparée du rendu.

### 3.2 Séparation logique / visuelle

Le rendu 3D ne doit pas devenir la source de vérité des règles spatiales.

**Couche logique**
- coordonnées de grille ;
- occupation des cases ;
- collisions ;
- déplacement ;
- distances et portées ;
- ligne de vue ;
- état des objets et unités.

**Couche visuelle**
- géométrie 3D ;
- matériaux et textures ;
- éclairage et ombres ;
- animations ;
- effets visuels ;
- caméra et post-traitement.

Cette séparation permet de modifier la caméra, les modèles ou les effets sans casser les règles tactiques.

### 3.3 Terrains et environnements

Familles de terrains prévues :

- herbe et végétation ;
- sable et désert ;
- eau et milieux humides ;
- roche et relief ;
- murs, obstacles et structures ;
- intérieurs, donjons et zones souterraines.

Les propriétés de gameplay d'un terrain (franchissabilité, coût de déplacement, couverture, danger, hauteur) doivent être stockées indépendamment de son apparence.

### 3.4 Ambiance dynamique

Le système visuel pourra intégrer :

- cycle jour/nuit ;
- météo ;
- brouillard et visibilité ;
- éclairage local ;
- effets d'environnement ;
- animations et particules.

Ces effets doivent rester paramétrables et ne pas dégrader la lisibilité des combats.

---

## 4. Monde et exploration

### 4.1 Organisation conceptuelle

Le monde peut être structuré selon une hiérarchie :

`Univers → Régions → Zones → Cartes → Tuiles → Objets`

Une région regroupe plusieurs zones. Une zone peut contenir une ville, un lieu d'intérêt, une zone de combat, un donjon ou un espace naturel.

### 4.2 Types de lieux

- villes et villages ;
- points d'intérêt (POI) ;
- zones de collecte ;
- arènes ;
- donjons ;
- zones de boss ;
- espaces de transition ;
- lieux d'événements.

### 4.3 Génération procédurale

La génération procédurale est une orientation d'évolution. Elle devra s'appuyer sur :

- une graine reproductible ;
- des règles de génération versionnées ;
- des contraintes de connectivité ;
- des contrôles de jouabilité ;
- des validations de collisions et de navigation ;
- une séparation entre génération du contenu et persistance des modifications des joueurs.

Une carte générée doit pouvoir être reproduite à partir de sa graine et de la version de son générateur.

### 4.4 Chargement du monde

L'architecture cible privilégie le chargement par zones ou segments. Les objets éloignés ne doivent pas rester inutilement actifs. Le streaming doit prendre en compte la position du joueur, les transitions et les ressources déjà chargées.

---

## 5. Combat et systèmes tactiques

### 5.1 Orientation

Le combat est conçu comme un système hybride : une couche tactique structurée par des règles spatiales et une présentation dynamique permettant des interactions fluides.

### 5.2 Briques fonctionnelles

- sélection d'une unité ou d'un personnage ;
- déplacement sur grille ;
- calcul des distances et portées ;
- vérification des obstacles ;
- ligne de vue ;
- compétences et temps de recharge ;
- dégâts, défense et effets d'état ;
- initiative ou ordre d'action, selon le mode retenu ;
- victoire, défaite et récompenses ;
- journal de combat.

### 5.3 Résolution déterministe

Les règles de combat doivent être exécutées dans un ordre défini. Les entrées, états initiaux et résultats doivent pouvoir être reproduits dans les tests.

Exemple de pipeline conceptuel :

`Commande → Validation → Calcul de portée → Résolution → Mise à jour d'état → Événement → Synchronisation`

Les résultats critiques ne doivent pas dépendre exclusivement du client. Le serveur doit vérifier les actions et appliquer les règles faisant autorité.

### 5.4 Boss et rencontres

Les boss peuvent utiliser des phases, télégraphes d'attaque, zones de danger, résistances et conditions spécifiques. Les mécaniques doivent être lisibles avant leur résolution et testées contre les cas limites.

---

## 6. Progression et économie

### 6.1 Progression mixte

La progression peut combiner :

- expérience et niveaux ;
- compétences ;
- équipements ;
- spécialisations ;
- objectifs et succès ;
- progression collective ou liée au monde.

Les formules d'expérience, plafonds, coûts et effets doivent être centralisés dans des paramètres versionnés, plutôt que dispersés dans l'interface.

### 6.2 Inventaire et objets

Chaque objet doit disposer d'un identifiant stable et d'un schéma explicite. Les propriétés possibles incluent catégorie, rareté, poids, durabilité, statistiques, propriétaire et règles d'utilisation.

### 6.3 Économie pilotée par les joueurs

Boucles économiques envisagées :

`Collecte → Transformation → Fabrication → Échange → Utilisation`

Les mécanismes économiques doivent prévoir :

- propriété et transfert des objets ;
- validation atomique des transactions ;
- historique des opérations ;
- prévention des duplications ;
- limites et contrôles anti-abus ;
- mécanismes d'équilibrage documentés ;
- observabilité des flux économiques.

Aucune monnaie, valeur d'objet ou règle de marché ne doit être considérée comme définitive sans spécification et tests d'équilibrage.

---

## 7. Architecture technique

### 7.1 Technologies du socle backend

Le premier socle API ajouté dans `apps/api/` utilise :

- **Node.js 22 + TypeScript** pour le runtime ;
- **Fastify** pour l'API HTTP ;
- **PostgreSQL standard** pour les données métier ;
- **OIDC/JWKS** via `jose` pour vérifier les jetons d'identité ;
- **Zod** pour valider les entrées ;
- **Vitest** pour les tests.

La direction retenue est indépendante de tout BaaS. Supabase n'est pas une dépendance de l'architecture cible. Le front-end et le moteur de jeu doivent être raccordés à cette API via des contrats versionnés; leur état d'intégration doit être vérifié séparément.

### 7.2 Architecture logique cible

`Interface → Application → Systèmes de jeu → Services → Persistance`

**Interface**
- menus ;
- HUD ;
- inventaire ;
- carte ;
- panneaux de personnage ;
- interface de combat.

**Application**
- navigation ;
- état de session ;
- orchestration des écrans ;
- gestion des événements d'interface.

**Systèmes de jeu**
- monde ;
- grille et navigation ;
- unités ;
- combat ;
- inventaire ;
- progression ;
- économie ;
- génération.

**Services**
- authentification ;
- données ;
- synchronisation ;
- journalisation ;
- validation serveur ;
- télémétrie.

**Persistance**
- profils ;
- personnages ;
- inventaires ;
- cartes et états du monde ;
- transactions ;
- événements.

Cette architecture est une cible de référence : les modules doivent être rapprochés progressivement de cette organisation sans déplacer artificiellement du code stable.

### 7.3 Règles d'architecture

- Les règles métier ne doivent pas dépendre des composants React.
- Les fonctions de calcul doivent être testables sans navigateur.
- Les schémas de données doivent être versionnés.
- Les appels réseau doivent passer par des services identifiables.
- Les erreurs doivent être explicites et exploitables.
- Les états temporaires de l'interface doivent être séparés des données persistées.
- Les événements synchronisés doivent posséder un format stable et versionné.

---

## 8. Organisation du code

L'organisation exacte doit suivre l'arborescence réelle du dépôt. La structure suivante est une proposition de référence, pas une affirmation sur les dossiers déjà présents :

```text
freedom-arena/
├── public/                  # Ressources statiques publiques
├── src/
│   ├── app/                 # Initialisation et orchestration
│   ├── components/          # Composants d'interface réutilisables
│   ├── features/            # Fonctionnalités verticales
│   │   ├── character/
│   │   ├── inventory/
│   │   ├── world/
│   │   ├── combat/
│   │   └── economy/
│   ├── game/                # Moteur et règles de jeu
│   │   ├── grid/
│   │   ├── world/
│   │   ├── entities/
│   │   ├── combat/
│   │   └── generation/
│   ├── lib/                 # Adaptateurs et bibliothèques
│   ├── services/            # API, données et synchronisation
│   ├── styles/              # Styles et thèmes
│   ├── types/               # Types et contrats partagés
│   └── main.tsx             # Point d'entrée éventuel
├── tests/                   # Tests unitaires et d'intégration
├── docs/                    # Spécifications et décisions
├── scripts/                 # Outils de développement
├── .env.example             # Variables d'environnement fictives
├── package.json
├── tsconfig.json
└── README.md
```

Ne pas créer ou déplacer des fichiers uniquement pour faire correspondre cette arborescence. Toute réorganisation doit être progressive, testée et documentée.

---

## 9. Données et services

### 9.1 Modèles de données conceptuels

Les entités métier à formaliser comprennent notamment :

| Entité | Rôle |
|---|---|
| Player | Compte ou identité de joueur |
| Character | Personnage jouable |
| Inventory | Conteneur d'objets |
| Item | Définition d'un objet |
| WorldRegion | Région du monde |
| WorldZone | Zone explorable |
| WorldEntity | Entité présente dans le monde |
| CombatSession | Rencontre ou instance de combat |
| CombatEvent | Événement de résolution |
| Transaction | Opération économique |
| Progression | État d'évolution |

Les clés, relations, contraintes et règles d'accès doivent être définies dans les migrations et les politiques de sécurité, et non seulement dans les types du client.

### 9.2 Temps réel

Les échanges temps réel devront spécifier :

- le type d'événement ;
- l'identifiant de session ;
- l'horodatage ou numéro de séquence ;
- la version du schéma ;
- les règles de reconnexion ;
- les mécanismes de déduplication ;
- la gestion des événements reçus dans le désordre.

### 9.3 Backend indépendant du fournisseur

Le Production Hub et les futurs services de jeu s'appuient sur une API métier distincte de l'hébergeur :

- PostgreSQL standard comme moteur relationnel ;
- API Node.js/TypeScript comme frontière d'accès aux données ;
- identité OIDC avec correspondance issuer/subject vers un UUID interne ;
- stockage objet compatible S3 pour les médias et assets ;
- WebSocket pour les événements temps réel, après implémentation ;
- migrations versionnées et rôles SQL séparés.

Le fournisseur d'hébergement PostgreSQL reste remplaçable. Scaleway est un candidat de déploiement, mais aucun cluster distant n'a été provisionné.

---

## 10. Installation et démarrage

### 10.1 Prérequis

- Git ;
- Node.js dans la plage de version déclarée par le projet ;
- npm dans la plage de version déclarée par le projet ;
- un terminal ;
- un navigateur moderne.

**Important :** vérifier les champs `engines` et `scripts` de `package.json` avant d'installer ou d'exécuter le projet. Le dépôt a précédemment été travaillé avec une cible Node.js 22.x et npm 10.x ; cette indication doit être comparée au manifeste actuel.

Vérifier les versions :

```bash
node --version
npm --version
git --version
```

### 10.2 Récupération du dépôt

```bash
git clone https://github.com/LAEYES/freedom-arena.git
cd freedom-arena
```

### 10.3 Installation

```bash
npm install
```

Si le dépôt contient un fichier `package-lock.json` cohérent et que l'installation doit être reproductible en CI :

```bash
npm ci
```

Utiliser une seule méthode d'installation par environnement et conserver le fichier de verrouillage dans Git.

### 10.4 Démarrage

Consulter d'abord les scripts réellement déclarés dans `package.json` :

```bash
npm run
```

Si le script `dev` est présent :

```bash
npm run dev
```

Vite affiche alors l'adresse locale du serveur de développement. Ne pas supposer un port fixe : utiliser celui indiqué par le terminal.

### 10.5 Démarrage du backend API

Depuis le dossier `apps/api` :

```bash
docker compose up -d db
npm install
cp .env.example .env
```

Appliquer les migrations dans l'ordre indiqué dans `apps/api/migrations/README.md`, puis configurer un fournisseur OIDC de test. Le serveur ne démarre pas tant que les paramètres d'identité et de base ne sont pas valides.

```bash
npm run dev
```

Cette procédure concerne uniquement le socle API. Elle ne démarre pas encore le client du jeu ni un serveur multijoueur.

### 10.5 Compilation et tests

Exécuter uniquement les scripts présents dans le manifeste. Les commandes usuelles, si elles sont définies, sont :

```bash
npm run build
npm run test
npm run lint
npm run typecheck
```

Un script absent doit être ajouté et documenté explicitement avant d'être intégré à la procédure automatisée.

---

## 11. Configuration

Créer un fichier local à partir du modèle fourni, si celui-ci existe :

```bash
cp .env.example .env.local
```

Pour l'API, utiliser le modèle `apps/api/.env.example` et créer un fichier local `apps/api/.env`. Les variables principales sont `DATABASE_URL`, `AUTH_ISSUER`, `AUTH_AUDIENCE` et `AUTH_JWKS_URL`.

Règles impératives :

- ne jamais committer `.env`, `.env.local` ou des secrets ;
- ne jamais exposer les identifiants PostgreSQL dans le navigateur ;
- ne pas confondre jeton public et secret serveur ;
- documenter chaque variable : usage, environnement, caractère obligatoire ou facultatif ;
- fournir uniquement des valeurs fictives dans les fichiers `.env.example`.

---

## 12. Développement et qualité

### 12.1 TypeScript

- éviter `any` lorsque le type peut être défini ;
- typer les entrées et sorties des systèmes ;
- valider les données externes à leur frontière ;
- éviter les conversions silencieuses ;
- centraliser les types partagés et contrats d'événements.

### 12.2 React et interface

- privilégier des composants ciblés et réutilisables ;
- isoler les calculs métier de l'affichage ;
- maîtriser les états asynchrones ;
- prévoir les états chargement, erreur, vide et reconnexion ;
- préserver l'accessibilité clavier et les contrastes ;
- éviter les rendus coûteux et les mises à jour globales inutiles.

### 12.3 Graphismes et ressources

- utiliser des formats adaptés à la plateforme ;
- optimiser les textures et géométries ;
- documenter la provenance et les licences des ressources ;
- utiliser des niveaux de détail si nécessaire ;
- mutualiser les matériaux et ressources répétées ;
- charger et libérer les ressources au bon moment.

### 12.4 Conventions

- noms explicites ;
- fonctions courtes et à responsabilité claire ;
- erreurs traitées à la frontière des systèmes ;
- commentaires pour les décisions non évidentes, pas pour paraphraser le code ;
- aucune donnée sensible dans les logs ;
- aucun changement massif non relié à une tâche identifiée.

---

## 13. Sécurité

La sécurité doit être intégrée à chaque étape du développement.

### 13.1 Dépôt GitHub

- activer l'authentification multifacteur du compte ;
- limiter les droits d'accès au strict nécessaire ;
- protéger la branche principale contre les poussées directes lorsque le flux de travail le permet ;
- exiger les vérifications automatisées avant fusion ;
- examiner les dépendances et alertes de sécurité ;
- ne jamais publier de jetons, mots de passe, clés privées ou fichiers de configuration réels.

### 13.2 Application

- valider les entrées côté serveur ;
- appliquer des autorisations à chaque opération sensible ;
- limiter les tentatives et comportements automatisés abusifs ;
- journaliser les opérations critiques sans exposer de secrets ;
- contrôler les dépendances et leurs versions ;
- prévoir sauvegardes et procédure de restauration.

### 13.3 Intégrité du jeu

Le client ne doit pas être l'autorité finale pour :

- les soldes et transactions ;
- la propriété des objets ;
- les récompenses ;
- les résultats de combat ;
- les permissions ;
- les changements persistants du monde.

Les contrôles anti-triche doivent être conçus autour de la validation serveur, de la cohérence des événements et de la détection d'anomalies. Une simple validation visuelle dans le navigateur n'est pas une protection.

---

## 14. Performance et optimisation

### 14.1 Rendu

Mesurer avant d'optimiser. Les indicateurs utiles incluent :

- temps de rendu d'une frame ;
- fréquence d'images ;
- mémoire CPU et GPU ;
- nombre d'objets visibles ;
- appels de rendu ;
- taille et temps de chargement des ressources.

### 14.2 Monde

- chargement spatial par zones ;
- culling des éléments invisibles ;
- niveaux de détail ;
- instanciation des objets répétés ;
- limitation des effets simultanés ;
- libération des ressources hors zone.

### 14.3 Réseau

- réduire les données synchronisées ;
- envoyer des changements d'état plutôt que des instantanés complets lorsque pertinent ;
- regrouper les événements ;
- prévoir une stratégie de reconnexion ;
- mesurer latence, pertes et volume de données.

### 14.4 Objectifs de performance

Les seuils chiffrés doivent être établis après mesure sur des configurations de référence. Aucun objectif FPS, latence ou consommation mémoire n'est réputé atteint sans rapport de test reproductible.

---

## 15. Tests et validation

### 15.1 Niveaux de test

| Niveau | Vérification |
|---|---|
| Unitaire | Fonctions et règles isolées |
| Intégration | Interaction entre systèmes |
| Interface | Parcours utilisateur |
| Données | Schémas, migrations et politiques d'accès |
| Réseau | Synchronisation et reconnexion |
| Performance | Charge, rendu et mémoire |
| Régression | Non-régression des fonctionnalités existantes |

### 15.2 Systèmes prioritaires à tester

- calcul de déplacement sur grille ;
- collisions et obstacles ;
- portée et ligne de vue ;
- résolution des dégâts ;
- états et effets de combat ;
- inventaire et transferts ;
- transactions économiques ;
- génération reproductible ;
- sauvegarde et restauration ;
- reconnexion et événements dupliqués.

### 15.3 Critères d'acceptation d'une fonctionnalité

Une fonctionnalité est considérée comme prête à être intégrée lorsque :

1. son comportement attendu est spécifié ;
2. ses cas limites sont identifiés ;
3. ses types et contrats sont cohérents ;
4. les tests pertinents passent ;
5. les erreurs sont traitées ;
6. les implications de sécurité sont examinées ;
7. la documentation est mise à jour ;
8. aucune régression bloquante n'est connue.

---

## 16. Feuille de route

Les lots ci-dessous décrivent une séquence de travail. Ils ne constituent pas une déclaration que ces fonctions sont déjà terminées.

### Lot 0 — Assainissement et fondations

- [ ] inventorier les fichiers et dépendances ;
- [ ] confirmer les versions Node/npm supportées ;
- [ ] stabiliser installation, compilation et typage ;
- [ ] remettre les tests en état ;
- [ ] définir les conventions de code ;
- [ ] protéger la branche principale ;
- [ ] documenter les variables d'environnement.

### Lot 1 — Socle applicatif

- [ ] initialisation de l'application ;
- [ ] navigation et structure des écrans ;
- [ ] gestion de session ;
- [ ] composants d'interface fondamentaux ;
- [ ] gestion centralisée des erreurs ;
- [ ] configuration des environnements.

### Lot 2 — Moteur spatial

- [ ] modèle de grille ;
- [ ] coordonnées et transformations ;
- [ ] occupation et collisions ;
- [ ] déplacement ;
- [ ] navigation ;
- [ ] données de terrain ;
- [ ] tests déterministes.

### Lot 3 — Monde et rendu 3D

- [ ] caméra isométrique hybride ;
- [ ] rendu stylisé ;
- [ ] terrains et matériaux ;
- [ ] chargement des zones ;
- [ ] POI et structures ;
- [ ] éclairage et ambiance ;
- [ ] profilage GPU/CPU.

### Lot 4 — Personnages et interface de jeu

- [ ] création et profil ;
- [ ] statistiques ;
- [ ] équipement ;
- [ ] inventaire ;
- [ ] HUD ;
- [ ] sauvegarde.

### Lot 5 — Combat

- [ ] moteur de résolution ;
- [ ] portée et ligne de vue ;
- [ ] compétences ;
- [ ] effets d'état ;
- [ ] IA de combat ;
- [ ] rencontres et boss ;
- [ ] journal et tests de simulation.

### Lot 6 — Persistance et multijoueur

- [ ] schémas et migrations ;
- [ ] autorisations ;
- [ ] synchronisation ;
- [ ] gestion des sessions ;
- [ ] reconnexion ;
- [ ] validation serveur ;
- [ ] tests de concurrence.

### Lot 7 — Progression et économie

- [ ] expérience et niveaux ;
- [ ] compétences ;
- [ ] ressources ;
- [ ] fabrication ;
- [ ] échanges ;
- [ ] transactions atomiques ;
- [ ] suivi anti-duplication et équilibrage.

### Lot 8 — Contenu et génération

- [ ] régions et zones ;
- [ ] génération reproductible ;
- [ ] donjons ;
- [ ] événements ;
- [ ] boss et récompenses ;
- [ ] outils de création de contenu.

### Lot 9 — Préproduction et publication

- [ ] tests de charge ;
- [ ] audit sécurité ;
- [ ] optimisation ;
- [ ] sauvegarde et restauration ;
- [ ] pipeline de livraison ;
- [ ] documentation utilisateur ;
- [ ] procédure de déploiement et retour arrière.

---

## 17. Gestion Git et versions

### 17.1 Branches

Organisation recommandée :

- `main` : branche stable et intégrable ;
- `develop` : intégration continue, si le volume de travail le justifie ;
- `feature/<nom>` : fonctionnalité ;
- `fix/<nom>` : correction ;
- `hotfix/<nom>` : correction urgente.

Les branches déjà existantes doivent être inventoriées avant toute fusion ou suppression. Ne jamais supprimer une branche de sauvegarde sans vérifier qu'elle est intégrée et récupérable.

### 17.2 Commits

Préférer des messages explicites, par exemple :

```text
feat(combat): add line-of-sight validation
fix(world): correct grid coordinate conversion
refactor(ui): isolate inventory panel state
test(engine): cover movement edge cases
docs: update architecture and setup guide
chore(deps): update development dependencies
```

### 17.3 Pull requests

Chaque pull request doit préciser :

- objectif ;
- périmètre ;
- changements principaux ;
- captures d'écran pour les changements visuels ;
- tests exécutés ;
- risques et limites ;
- migrations ou variables nécessaires.

### 17.4 Versionnement

Utiliser le versionnement sémantique lorsque les versions publiées seront établies :

- `MAJOR` : rupture de compatibilité ;
- `MINOR` : fonctionnalité compatible ;
- `PATCH` : correction compatible.

Les formats de sauvegarde et schémas de données nécessitent leur propre stratégie de migration.

---

## 18. Contribution

Les contributions doivent rester ciblées, vérifiables et compatibles avec l'architecture.

Procédure générale :

1. ouvrir ou identifier une tâche ;
2. décrire le comportement attendu ;
3. créer une branche dédiée ;
4. effectuer un changement limité ;
5. ajouter ou adapter les tests ;
6. exécuter les contrôles disponibles ;
7. documenter les impacts ;
8. soumettre une pull request.

Ne pas inclure dans une contribution :

- secrets ou données personnelles ;
- ressources sans licence vérifiée ;
- fichiers générés volumineux non nécessaires ;
- refactorisations sans rapport avec la tâche ;
- changements de schéma non documentés.

---

## 19. Documentation

La documentation doit évoluer avec le code. Les documents techniques recommandés :

| Document | Contenu |
|---|---|
| `docs/ARCHITECTURE.md` | Architecture applicative et dépendances |
| `docs/GAME_DESIGN.md` | Règles et expérience de jeu |
| `docs/ART_DIRECTION.md` | Direction artistique et pipeline visuel |
| `docs/WORLD_SYSTEM.md` | Monde, cartes, zones et génération |
| `docs/COMBAT_SYSTEM.md` | Résolution et règles de combat |
| `docs/ECONOMY.md` | Ressources, échanges et transactions |
| `docs/DATA_MODEL.md` | Modèles, relations et migrations |
| `docs/SECURITY.md` | Menaces, autorisations et contrôles |
| `docs/TEST_PLAN.md` | Stratégie et couverture de tests |
| `docs/DECISIONS/` | Décisions d'architecture (ADR) |

Une décision structurante doit indiquer le contexte, les options considérées, la décision prise, ses conséquences et sa date.

---

## 20. État du projet et limites connues

Freedom Arena est en développement. Les choix de conception présentés ici servent de référence, mais le statut de chaque fonction doit être confirmé dans le code, les tests et les environnements déployés.

À la date de rédaction de cette documentation :

- le dépôt GitHub de référence est `LAEYES/freedom-arena` ;
- la branche par défaut annoncée par GitHub est `main` ;
- la direction de conception est un RPG tactique multijoueur en monde ouvert ;
- les orientations combat hybride, économie pilotée par les joueurs et progression mixte sont retenues ;
- le rendu cible est stylisé, avec caméra hybride et logique spatiale sur grille ;
- les fonctionnalités, performances, sécurités et déploiements doivent être validés individuellement avant d'être annoncés comme opérationnels.

Les éléments suivants ne doivent pas être considérés comme garantis par ce README : disponibilité permanente d'un serveur, fonctionnement complet du multijoueur, économie active, génération procédurale en production, absence de bugs, compatibilité universelle ou performances mesurées.

La règle de publication est simple : **annoncer ce qui est vérifié, distinguer ce qui est en cours et documenter ce qui reste à faire.**

---

## 21. Licence et propriété intellectuelle

Aucune licence open source ne doit être présumée tant qu'un fichier `LICENSE` n'a pas été ajouté et validé par le détenteur des droits.

En l'absence de licence explicite, les droits restent réservés selon le droit applicable. Avant toute publication de code, d'illustrations, de modèles 3D, de sons, de polices ou de données, vérifier :

- le titulaire des droits ;
- la licence et ses obligations ;
- les droits de redistribution et de modification ;
- les autorisations relatives aux marques et contenus tiers ;
- la traçabilité des ressources.

---

## Liens

- **Dépôt source :** https://github.com/LAEYES/freedom-arena
- **Aperçu du jeu :** https://freedom-arena-tactics.base44.app
- **Organisation du projet :** dépôt GitHub et documentation versionnée.

---

*Freedom Arena — construire un monde cohérent, tactique, évolutif et techniquement maîtrisé.*
