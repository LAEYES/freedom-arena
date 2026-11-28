# FA-HUB — Workflow, transitions et contrôles

**Version :** 1.0.0 — procédure proposée, validation humaine requise.

## 1. Cycle de vie

| État source | État cible | Conditions minimales |
|---|---|---|
| PROPOSED | TRIAGE | Demande et demandeur identifiés |
| TRIAGE | BRIEF | Valeur, périmètre, bureau pilote définis |
| BRIEF | READY | Critères, estimation, risques, dépendances renseignés |
| READY | IN_PROGRESS | Capacité et responsable affectés |
| IN_PROGRESS | REVIEW | Livrable et auto-contrôles disponibles |
| REVIEW | IN_PROGRESS | Retours nécessitant correction |
| REVIEW | INTEGRATED | Revue acceptée et intégration référencée |
| INTEGRATED | VERIFIED | Tests pertinents exécutés avec preuves |
| VERIFIED | ACCEPTED | Validation humaine explicite |
| Tout état actif | BLOCKED | Blocage, impact, propriétaire et condition de sortie renseignés |
| État remplacé | DEPRECATED | Remplacement et lien vers successeur |

Les états TRIAGE et BRIEF complètent le vocabulaire de production existant; ils ne remplacent pas les états normalisés du référentiel des bureaux sans validation.

## 2. Checklist d'entrée READY

- [ ] Objectif utilisateur ou gameplay défini.
- [ ] Périmètre et exclusions explicites.
- [ ] Responsable fonctionnel et bureau pilote définis.
- [ ] Critères d'acceptation mesurables.
- [ ] Dépendances identifiées et sans cycle non résolu.
- [ ] Risques et contraintes techniques documentés.
- [ ] Estimation et cible de livraison indiquées.

## 3. Revue inter-bureaux

La revue vérifie : conformité au brief, cohérence des interfaces, respect des conventions, compatibilité technique, performances, accessibilité si applicable, provenance/licence, tests et documentation. Chaque remarque est qualifiée BLOCKER, MAJOR, MINOR ou NOTE et possède un propriétaire.

## 4. Porte d'intégration

Avant intégration : branche et commit identifiés, tests prévus exécutés, conflits résolus, migration/régression analysée, procédure de retour arrière définie si le changement est risqué. Une fusion de PR prouve uniquement l'intégration Git, pas la qualité finale du jeu.

## 5. Porte VERIFIED

Enregistrer :
- commit exact et build concerné;
- environnement, plateforme et versions;
- commandes/tests exécutés;
- résultat et logs;
- défauts connus et limites;
- preuve visuelle lorsque le rendu est concerné.

Échec d'un contrôle critique = VERIFIED refusé ou limité explicitement au périmètre testé.

## 6. Porte ACCEPTED

L'acceptation mentionne l'approbateur humain, la date, le périmètre, la version et les preuves consultées. Sans approbateur, conserver VERIFIED ou REVIEW.

## 7. Gestion des blocages

Tout blocage comprend : cause, conséquence, sévérité, propriétaire, dépendance, prochaine action et date de revue. Les P0 sont escaladés immédiatement; les P1 au prochain point de pilotage au plus tard.

## 8. Automatisation future

Automatisable après implémentation et tests : validation de schéma, contrôle des IDs, liens morts, présence des champs requis, extraction CI, détection des dépendances cycliques. Non automatisable sans approbation : arbitrage artistique, décision de sécurité, acceptation produit et publication.
