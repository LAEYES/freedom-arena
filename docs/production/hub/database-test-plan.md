# FA-HUB — Matrice de validation PostgreSQL/API

**Version :** 0.3.0 — plan de tests; tests unitaires/API écrits, exécution CI à confirmer  
**Schéma associé :** [Schéma PostgreSQL portable](./sql/001_schema_proposal.sql)  
**Architecture :** [Backend indépendant](./backend-architecture.md)

## Préconditions

Le socle API contient des tests Vitest pour les permissions, la validation des schémas et quelques scénarios Fastify avec base simulée. Ils ne remplacent pas les tests PostgreSQL réels décrits ci-dessous.

- PostgreSQL local isolé, version cible documentée.
- API de test et fournisseur OIDC simulé ou environnement de test.
- Deux comptes membres de bureaux différents, un viewer et un non-membre.
- Données synthétiques uniquement; aucun secret de production.

## Matrice d'autorisation API

| Scénario | Résultat attendu |
|---|---|
| Utilisateur non membre lit un workspace | 403 ou ressource masquée |
| Membre lit les tâches de son workspace | Autorisé |
| Viewer crée ou modifie une tâche | 403 |
| Contributor crée une tâche | 403 |
| Contributor ajoute une preuve | Autorisé |
| Office lead crée une tâche dans son bureau | Autorisé |
| Office lead crée/modifie une tâche d'un autre bureau | 403 |
| Office lead déplace une tâche vers un autre bureau | 403 |
| Producer gère tâches, risques et décisions | Autorisé |
| Utilisateur s'attribue un rôle | Refus |
| Client appelle directement PostgreSQL | Impossible depuis le réseau public |
| Client tente d'écrire un audit event | Refus |
| Subject OIDC inconnu du registre | 403 |
| Utilisateur interne suspendu | Authentification refusée |
| Panne du registre d'identité / PostgreSQL | 503, sans être confondue avec un token invalide |
| API de confiance écrit un audit event | Autorisé |
| Dépendance référence une tâche d'un autre workspace | Refus par FK |
| Preuve relie un asset ou une tâche d'un autre workspace | Refus par FK |

## Tests d'intégrité SQL

1. Rejeter un task_key dupliqué dans le même workspace.
2. Rejeter une priorité ou un statut hors enum/check.
3. Rejeter une dépendance d'une tâche vers elle-même.
4. Rejeter une preuve sans tâche ni asset.
5. Rejeter une décision APPROVED sans approbateur, date et option.
6. Vérifier les index workspace/status/priority/office.
7. Vérifier suppressions, contraintes et comportement des FK.
8. Vérifier les rôles SQL runtime/migration et les privilèges minimaux.

## Tests métier/API à ajouter

- Graphe de dépendances acyclique; détection des cycles au niveau service.
- Transitions d'état autorisées et motifs obligatoires pour BLOCKED/DEPRECATED.
- Preuve E2 minimum pour VERIFIED; approbateur humain pour ACCEPTED.
- Horodatage UTC, pagination stable et filtres multi-critères.
- Conflits concurrents via version/ETag ou optimistic locking.
- Journal append-only côté serveur pour les changements sensibles.
- Tests d'injection, validation de schéma, rate limiting et révocation de session.
- Sauvegarde/restauration et test de reprise.
- Tests de charge API et connexions PostgreSQL.

## Statut

Aucun test n'a été exécuté sur une base distante. Ce document définit les cas attendus et ne constitue pas une preuve de conformité ni une validation de production.
