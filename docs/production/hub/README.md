# FA-PRODUCTION-HUB-001 — Centre de pilotage de production

**Version :** 1.0.0  
**Statut :** spécification documentaire — validation humaine requise  
**Périmètre :** pilotage transversal des bureaux Freedom Arena  
**Référentiel associé :** [Bureaux de production](../bureaux/README.md)

## 1. Mission

Centraliser les demandes, lots, assets, dépendances, risques, décisions et preuves de livraison. Le hub est à ce stade un référentiel documentaire versionné dans Git. Il ne constitue pas encore une application web, une base de données active ou un orchestrateur automatique.

## 2. Architecture fonctionnelle

| Registre | Identifiant | Objet | Source de vérité |
|---|---|---|---|
| Backlog | FA-HUB-REG-TASK | Demandes et tâches | Issues/registre validé |
| Assets | FA-HUB-REG-ASSET | Assets 2D/3D/audio/UI | Fiches d'assets + dépôt |
| Dépendances | FA-HUB-REG-DEP | Relations entre lots | Liens ID explicites |
| Risques | FA-HUB-REG-RISK | Risques et blocages | Journal de risques |
| Décisions | FA-HUB-REG-DEC | Arbitrages et validations | Décisions versionnées |
| Builds | FA-HUB-REG-BUILD | Builds et résultats QA | CI + artefacts |
| Changements | FA-HUB-REG-CHANGE | Modifications structurantes | PR/commits |

## 3. Flux opérationnel

`INTAKE → TRIAGE → BRIEF → ESTIMATION → READY → IN_PROGRESS → REVIEW → INTEGRATED → VERIFIED → ACCEPTED`

Les états `BLOCKED` et `DEPRECATED` sont transversaux. Chaque transition doit enregistrer date, acteur, motif et référence de preuve. Une PR fusionnée ne vaut pas acceptation produit.

## 4. Priorisation

- **P0 — Critique :** sécurité, perte de données, exploit majeur, build bloqué ou défaut rendant le jeu inutilisable.
- **P1 — Haute :** chemin critique du prochain incrément jouable.
- **P2 — Normale :** amélioration importante, fonctionnalité secondaire ou dette planifiée.
- **P3 — Basse :** polish, variante ou amélioration différable.

Score de triage facultatif : `Score = Impact × Urgence × Confiance`, chaque facteur noté de 1 à 5. Le score aide au tri, mais ne remplace pas l'arbitrage de sécurité, de dépendances ou de capacité.

## 5. Règles de dépendances

- Un lot dépendant ne passe pas à `READY` si une dépendance obligatoire est inconnue ou bloquée.
- Les dépendances sont référencées par ID, jamais par un titre libre seul.
- Détecter les cycles avant de planifier; un cycle doit être résolu ou explicitement découpé.
- Distinguer dépendance bloquante, recommandée et informative.
- Les changements d'interface entre bureaux doivent préciser producteur, consommateur, contrat et version.

## 6. Contrôles qualité et livraison

Contrôles attendus selon le type de lot : format et nomenclature, licence/provenance, dimensions/unités/pivot, budgets mémoire/CPU/GPU, compatibilité moteur, tests automatisés, revue visuelle, régression et traçabilité. Les contrôles non applicables doivent être marqués N/A avec justification.

Niveaux de preuve :
1. **E0 — Déclaration :** affirmation sans artefact vérifiable.
2. **E1 — Référence :** issue, fiche ou commit identifié.
3. **E2 — Exécution :** log de test, résultat CI ou capture datée.
4. **E3 — Reproductible :** procédure, environnement, version et résultat reproductible.

`VERIFIED` exige au minimum les preuves pertinentes E2; `ACCEPTED` exige validation humaine explicite et référencée.

## 7. Tableau de bord — indicateurs

Le tableau de bord est ici un modèle de reporting, non une interface calculée automatiquement.

- Volume par statut et priorité.
- Lots P0/P1 ouverts et âge des blocages.
- Dépendances bloquantes ouvertes.
- Taux de réussite CI et tests par build.
- Assets intégrés avec provenance/licence renseignée.
- Défauts QA ouverts par sévérité.
- Décisions en attente et délai d'arbitrage.
- Écart entre prévision et livraison.

Ne pas publier de pourcentage sans dénominateur, période et règle de calcul.

## 8. Cadence

- À chaque demande : enregistrement et triage.
- À chaque changement de statut : mise à jour du registre et des preuves.
- À chaque PR : revue du périmètre, des dépendances et des tests.
- À chaque build candidat : rapport QA et décision de diffusion.
- À chaque jalon : revue des risques, coûts techniques et dette.

## 9. Gouvernance

Les bureaux producteurs restent responsables de la qualité de leurs livrables. QA vérifie les critères; TA valide les contraintes techniques; BR assure la chaîne de build; la direction artistique arbitre la cohérence; le responsable produit désigné prend les décisions d'acceptation. Les responsabilités doivent être attribuées à des personnes identifiées avant toute mise en production.

## 10. Limites et évolution

Cette version définit les contrats de gestion et modèles de données. Elle ne crée pas de dashboard exécutable, de base de données, de synchronisation GitHub automatique ni d'agents autonomes. Toute automatisation future devra être testée, journalisée, réversible et soumise aux droits minimaux nécessaires.

## Documents du hub

- [Schéma des registres](./registry-schema.md)
- [Workflow et contrôles](./workflow.md)
- [Modèles de fiches et rapports](./templates.md)


## 11. Prototype de tableau de bord

Un prototype autonome est disponible dans [dashboard/index.html](./dashboard/index.html). Il fournit une vue de backlog, filtres, indicateurs, répartition par statut/bureau, création locale de tâches et export JSON. Il utilise un jeu de démonstration et le stockage local du navigateur; il n'est connecté ni à GitHub, ni à Supabase, ni à un service central. Les données locales ne doivent pas être considérées comme la source de vérité du projet.

Pour l'essayer, ouvrir le fichier HTML dans un navigateur moderne. Pour une mise en ligne, il faudra définir un hébergement, une authentification, une API et un stockage serveur, puis ajouter les tests et contrôles de sécurité correspondants.


## 12. Architecture données et backend

- [Architecture données et modèle d'accès](./database-architecture.md)
- [Proposition de schéma PostgreSQL/RLS](./sql/001_schema_proposal.sql) — revue uniquement, non appliquée
- [Matrice de tests SQL/RLS](./database-test-plan.md) — plan non exécuté

Aucun projet Supabase actif explicitement identifié comme cible Freedom Arena n'a été trouvé lors de l'inventaire. Aucun schéma n'a été appliqué et aucun service backend n'est déployé.
