# FA-PRODUCTION-HUB-DB-001 — Architecture données et sécurité

**Version :** 0.3.0  
**Statut :** architecture cible proposée — non déployée  
**Fournisseur candidat :** Scaleway (France)  
**Moteur :** PostgreSQL standard, sans dépendance Supabase

## Décision d'architecture

Supabase est retiré de l'architecture cible du Production Hub. Aucun service Supabase ne doit être requis par le client, l'API ou les migrations. Le schéma est maintenu en PostgreSQL portable afin de pouvoir être déplacé vers un autre hébergeur compatible PostgreSQL.

Scaleway est retenu comme candidat prioritaire pour l'hébergement PostgreSQL managé en région Paris. Ce choix est une recommandation d'architecture, pas une commande de création : aucun compte, cluster, serveur ou service n'a été provisionné.

## Modèle relationnel

- `fa_workspaces` : espaces de production.
- `fa_users` : identités internes UUID indépendantes d'un fournisseur.
- `fa_identities` : correspondance unique entre issuer/subject OIDC et utilisateur interne.
- `fa_workspace_memberships` : utilisateurs, rôles et bureau autorisé.
- `fa_tasks` : tâches, priorité, statut, critères et propriétaire.
- `fa_task_dependencies` : dépendances entre tâches, contraintes d'espace.
- `fa_assets` : registre d'assets et métadonnées techniques.
- `fa_risks` : risques, probabilité, impact et mitigation.
- `fa_decisions` : arbitrages et approbations.
- `fa_evidence` : preuves de commit, tests, build, revue et licence.
- `fa_audit_events` : journal append-only, écrit par le service backend.

## Contrat d'identité et autorisation

Les identifiants utilisateur sont des UUID opaques gérés par le fournisseur d'identité choisi. La base métier ne référence aucune table propriétaire comme `auth.users` et n'appelle aucune fonction propriétaire comme `auth.uid()`.

Rôles applicatifs : `owner`, `producer`, `office_lead`, `contributor`, `viewer`. Le service API authentifie les requêtes, charge l'adhésion, vérifie le workspace et le bureau, puis applique les autorisations. Le client n'accède jamais directement à PostgreSQL. Les opérations privilégiées, transitions de statut et écritures d'audit sont exclusivement côté serveur.

## Services cibles

| Couche | Cible proposée | Contrat |
|---|---|---|
| Base métier | Scaleway Managed PostgreSQL, région Paris | PostgreSQL standard, TLS, sauvegardes |
| API | Node.js + TypeScript (Fastify ou NestJS) | REST versionnée, validation stricte |
| Identité | OIDC/OAuth2 via fournisseur indépendant | JWT vérifié côté API, sessions sécurisées |
| Fichiers | Stockage objet compatible S3 | URLs signées, accès privé |
| Temps réel | WebSocket API | événements filtrés par workspace |
| Cache / présence | Redis managé, ultérieurement | ajouté uniquement après mesure de charge |
| CI/CD | GitHub Actions | migrations versionnées et déploiement contrôlé |

## Sécurité

- PostgreSQL non exposé publiquement; accès depuis réseau privé ou liste d'adresses autorisées.
- TLS obligatoire pour connexions base et API.
- Secrets stockés dans le gestionnaire de secrets du déploiement, jamais dans Git ou le client.
- Compte SQL runtime avec privilèges minimaux; compte migration séparé.
- Requêtes paramétrées, validation des entrées, limites de débit et journalisation sans secrets.
- Contrôle d'accès par workspace et office appliqué dans le service métier; tests négatifs obligatoires.
- Sauvegardes automatiques et exercice de restauration avant production.
- Journal d'audit append-only au niveau applicatif et contrôles d'intégrité.

## Déploiement et migration

1. Créer un environnement local PostgreSQL pour développement.
2. Exécuter le schéma portable et les tests d'intégrité localement.
3. Déployer un environnement de préproduction isolé.
4. Appliquer les migrations avec un compte dédié après revue.
5. Exécuter tests d'autorisation, sauvegarde/restauration et tests de charge.
6. Seulement après validation, provisionner la production et ouvrir le trafic.

Les migrations doivent rester compatibles PostgreSQL standard. Les extensions éventuelles seront listées, versionnées et justifiées. Aucun déploiement réel n'est déclaré à ce stade.

## Limites et preuves

Le schéma documentaire compte désormais onze tables, dont le registre utilisateur et le mapping OIDC. Les migrations API `001_initial.sql` et `002_identity_mapping.sql` constituent le chemin d'initialisation local. Le schéma reste une proposition statique. Aucun PostgreSQL Scaleway n'a été créé et aucune API n'est déployée. Les tests Vitest de permissions/API sont écrits, mais leur exécution CI n'est pas confirmée; aucun test PostgreSQL réel, test OIDC réel, test de charge ou test de restauration n'a été exécuté. La validation humaine du fournisseur, du budget et des paramètres de sécurité reste nécessaire.
