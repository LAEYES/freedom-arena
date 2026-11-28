# FA-PRODUCTION-HUB-DB-001 — Architecture données et sécurité

**Version :** 0.1.0  
**Statut :** proposition SQL en revue — non appliquée  
**Cible envisagée :** PostgreSQL/Supabase, à confirmer  
**Fichier SQL :** [001_schema_proposal.sql](./001_schema_proposal.sql)

## État de l'environnement Supabase

L'inventaire de l'espace Supabase connecté a retourné cinq projets, tous en état `INACTIVE`. Aucun projet nommé explicitement Freedom Arena n'a été identifié. Aucun projet n'a été restauré, créé ou modifié. Il serait incorrect d'appliquer ce schéma à un projet RPG ou à un projet d'un autre périmètre sans confirmation.

## Modèle relationnel proposé

- `fa_workspaces` : espaces de production.
- `fa_workspace_memberships` : utilisateurs, rôles et bureau autorisé.
- `fa_tasks` : tâches, priorité, statut, critères et propriétaire.
- `fa_task_dependencies` : dépendances entre tâches, contraintes d'espace.
- `fa_assets` : registre d'assets et métadonnées techniques.
- `fa_risks` : risques, probabilité, impact et mitigation.
- `fa_decisions` : arbitrages et approbations.
- `fa_evidence` : preuves de commit, tests, build, revue et licence.
- `fa_audit_events` : journal append-only au niveau des privilèges applicatifs.

## Modèle d'accès proposé

| Rôle | Lecture | Écriture | Restrictions |
|---|---|---|---|
| owner | Workspace | Toutes fonctions | Membres provisionnés côté serveur |
| producer | Workspace | Tâches, risques, décisions, assets | Pas de gestion des comptes |
| office_lead | Workspace | Tâches/assets de son bureau, dépendances | Bureau associé à l'adhésion |
| contributor | Workspace | Preuves, lecture | Pas d'arbitrage |
| viewer | Workspace | Lecture | Aucune écriture |

Les appartenances sont provisionnées par une opération administrative fiable; les utilisateurs ne peuvent pas s'attribuer eux-mêmes un rôle. Les politiques RLS s'appuient sur l'adhésion propre à l'utilisateur. Les écritures du journal d'audit sont réservées au backend de confiance; les clients authentifiés ne disposent que de la lecture. Aucune politique `anon` n'est prévue.

## Limites et contrôles avant déploiement

1. Revoir la portée réelle des rôles et les workflows de création des workspaces/memberships.
2. Tester RLS avec au minimum deux utilisateurs de deux bureaux et un utilisateur non membre.
3. Vérifier qu'un office lead ne peut pas déplacer une tâche vers un autre bureau ou workspace.
4. Vérifier les contraintes composites, les clés étrangères et les index.
5. Ajouter les triggers d'audit pour les changements critiques, puis vérifier leur modèle de sécurité.
6. Définir la rétention, les sauvegardes et les procédures de restauration.
7. Générer le fichier de migration avec Supabase CLI dans le projet local après choix du bon projet; ne pas renommer ce document en migration exécutable.
8. Exécuter les advisors sécurité/performance et les tests SQL/RLS avant toute mise en production.

## Ruptures Supabase à prendre en compte

Depuis le 30 octobre 2026, les nouvelles tables ne sont plus exposées automatiquement au Data API. Les grants doivent être explicites et RLS activé sur chaque table exposée. Le SQL proposé applique des grants à `authenticated` uniquement et n'accorde aucun accès à `anon`.

Supabase CLI v3 cible le stack local par défaut et exige une confirmation explicite pour les opérations hébergées; les pipelines doivent être adaptés avant une mise à niveau.

Références :
- [Sécurisation de la Data API et RLS](https://supabase.com/docs/guides/api/securing-your-api)
- [Changelog Supabase — exposition des tables](https://supabase.com/changelog?types=breaking-change)
- [Changelog Supabase — CLI v3](https://supabase.com/changelog?next=Y3Vyc29yOnYyOpK0MjAyMy0xMi0xM1QxOTo1MTowNlrOAFrphw%3D%3D&restPage=2)


## Contrat de service v0.1

Le client ne doit jamais recevoir de clé `service_role`. Les opérations de provisioning des espaces et adhésions, l'écriture du journal d'audit et les arbitrages privilégiés passent par une fonction serveur authentifiée. Le client utilise uniquement une clé publishable et une session Auth; RLS reste la frontière d'autorisation des données.

Les transitions `INTEGRATED → VERIFIED → ACCEPTED` doivent être contrôlées par le backend et accompagnées de références de preuve. Cette première proposition SQL ne crée pas encore de fonction de transition, de trigger d'audit ou de fonction Edge.
