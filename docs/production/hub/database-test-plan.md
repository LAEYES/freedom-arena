# FA-HUB — Matrice de validation SQL/RLS

**Version :** 0.1.0 — plan de tests, non exécuté  
**Schéma associé :** [Proposition SQL](./sql/001_schema_proposal.sql)

## Préconditions

- Projet Supabase de développement explicitement identifié et actif.
- Migration générée avec la version de CLI choisie et appliquée à une base isolée.
- Deux comptes de test membres de bureaux différents, un compte viewer et un compte non membre.
- Données synthétiques dédiées; aucune donnée de production.
- Clés publishable côté client; secret/service_role exclusivement côté serveur.

## Matrice d'autorisation

| Scénario | Résultat attendu |
|---|---|
| Utilisateur non membre lit un workspace | Refus / zéro ligne |
| Membre lit les tâches de son workspace | Autorisé |
| Viewer crée ou modifie une tâche | Refus |
| Contributor crée une tâche | Refus |
| Contributor ajoute une preuve | Autorisé |
| Office lead crée une tâche dans son bureau | Autorisé |
| Office lead crée une tâche dans un autre bureau | Refus |
| Office lead modifie une tâche vers un autre bureau | Refus |
| Office lead modifie une tâche d'un autre bureau | Refus |
| Producer crée/modifie une tâche du workspace | Autorisé |
| Producer gère les décisions et risques | Autorisé |
| Utilisateur tente de s'ajouter un rôle | Refus |
| Client tente d'écrire un audit event | Refus |
| Backend privilégié journalise un audit event | Autorisé |
| Dépendance référence une tâche d'un autre workspace | Refus par contrainte FK |
| Preuve relie un asset ou une tâche d'un autre workspace | Refus par FK composite |
| Client anon lit/écrit les tables | Refus |

## Tests d'intégrité

1. Rejeter un task_key dupliqué dans le même workspace.
2. Rejeter une priorité ou un statut hors enum.
3. Rejeter une dépendance d'une tâche vers elle-même.
4. Rejeter un lien d'évidence sans tâche ni asset.
5. Rejeter un statut de décision APPROVED sans approbateur, date et option.
6. Vérifier les index des requêtes workspace/status/priority/office.
7. Vérifier les suppressions en cascade et les suppressions d'utilisateurs.
8. Vérifier l'absence d'accès anon et l'activation RLS sur chaque table.

## Tests métier à ajouter avant production

- Graphe de dépendances acyclique; détection des cycles au niveau service.
- Transitions d'état autorisées et motifs obligatoires pour BLOCKED/DEPRECATED.
- Preuve E2 minimum pour VERIFIED; approbateur humain pour ACCEPTED.
- Horodatage UTC, pagination stable et filtres multi-critères.
- Conflits de mise à jour concurrents (optimistic locking/version).
- Journal d'audit append-only généré côté serveur pour changements sensibles.
- Sauvegarde/restauration et test de reprise.

## Statut

Aucun test SQL/RLS n'a été exécuté, car aucun projet Supabase actif identifié comme cible Freedom Arena n'est disponible dans l'inventaire connecté. Ce document définit les cas attendus et ne constitue pas une preuve de conformité.
