# FA-PRODUCTION-HUB-001 — Centre de pilotage de production

**Version :** 1.1.0  
**Statut :** spécification documentaire — validation humaine requise  
**Périmètre :** pilotage transversal des bureaux Freedom Arena  
**Référentiel associé :** [Bureaux de production](../bureaux/README.md)

## Mission

Centraliser les demandes, lots, assets, dépendances, risques, décisions et preuves de livraison. Le hub est à ce stade un référentiel documentaire versionné dans Git. Il ne constitue pas encore une application web connectée à un backend distant.

## Architecture fonctionnelle

| Registre | Identifiant | Objet | Source de vérité |
|---|---|---|---|
| Backlog | FA-HUB-REG-TASK | Demandes et tâches | Issues/registre validé |
| Assets | FA-HUB-REG-ASSET | Assets 2D/3D/audio/UI | Fiches d'assets + dépôt |
| Dépendances | FA-HUB-REG-DEP | Relations entre lots | Liens ID explicites |
| Risques | FA-HUB-REG-RISK | Risques et blocages | Journal de risques |
| Décisions | FA-HUB-REG-DEC | Arbitrages et validations | Décisions versionnées |
| Builds | FA-HUB-REG-BUILD | Builds et résultats QA | CI + artefacts |
| Changements | FA-HUB-REG-CHANGE | Modifications structurantes | PR/commits |

## Flux opérationnel

`INTAKE → TRIAGE → BRIEF → ESTIMATION → READY → IN_PROGRESS → REVIEW → INTEGRATED → VERIFIED → ACCEPTED`

Les états `BLOCKED` et `DEPRECATED` sont transversaux. Chaque transition doit enregistrer date, acteur, motif et référence de preuve. Une PR fusionnée ne vaut pas acceptation produit.

## Priorisation

- **P0 — Critique :** sécurité, perte de données, exploit majeur, build bloqué ou défaut rendant le jeu inutilisable.
- **P1 — Haute :** chemin critique du prochain incrément jouable.
- **P2 — Normale :** amélioration importante, fonctionnalité secondaire ou dette planifiée.
- **P3 — Basse :** polish, variante ou amélioration différable.

## Contrôles qualité et livraison

Contrôles attendus selon le type de lot : format et nomenclature, licence/provenance, dimensions/unités/pivot, budgets mémoire/CPU/GPU, compatibilité moteur, tests automatisés, revue visuelle, régression et traçabilité.

Niveaux de preuve : E0 déclaration, E1 référence, E2 exécution, E3 reproductible. `VERIFIED` exige les preuves pertinentes E2; `ACCEPTED` exige validation humaine explicite et référencée.

## Prototype de tableau de bord

[dashboard/index.html](./dashboard/index.html) est un prototype autonome avec filtres, indicateurs, création locale de tâches et export JSON. Il utilise des données de démonstration et le stockage local du navigateur. Il n'est pas connecté à un backend; les données locales ne sont pas la source de vérité.

## Architecture backend

- [Architecture backend indépendante du fournisseur](./backend-architecture.md)
- [Code API Node.js/TypeScript](../../../apps/api/README.md) — premier incrément, non déployé
- [Architecture données et sécurité](./database-architecture.md)
- [Schéma PostgreSQL portable](./sql/001_schema_proposal.sql) — proposition, non appliquée
- [Plan de tests PostgreSQL/API](./database-test-plan.md) — non exécuté

**Choix candidat :** Scaleway Managed PostgreSQL en région Paris. API Node.js/TypeScript, identité OIDC, stockage S3 et WebSocket. Scaleway n'a pas été provisionné. Le code du premier incrément API existe dans `apps/api/`, mais il n'est pas encore validé par exécution CI ni déployé.

## Gouvernance

Les bureaux producteurs restent responsables de la qualité de leurs livrables. QA vérifie les critères; TA valide les contraintes techniques; BR assure la chaîne de build; la direction artistique arbitre la cohérence; le responsable produit désigné prend les décisions d'acceptation.

Les automatisations futures devront être testées, journalisées, réversibles et soumises aux droits minimaux nécessaires.
