# FA-HUB — Schéma des registres

**Version :** 1.0.0 — schéma logique documentaire, non déployé en base de données.

## 1. Entité Task

| Champ | Type logique | Obligatoire | Règle |
|---|---|---:|---|
| id | string | oui | Unique, ex. FA-TA-LOD-001 |
| title | string | oui | Verbe + résultat attendu |
| bureau | enum/string | oui | Code bureau du référentiel |
| priority | enum P0–P3 | oui | Justification si P0/P1 |
| status | enum | oui | État normalisé |
| owner | string/null | oui | Identité ou UNASSIGNED |
| requester | string | oui | Bureau/personne demandeuse |
| description | string | oui | Périmètre et hors périmètre |
| acceptance_criteria | string[] | oui | Testables, non vides |
| dependencies | Dependency[] | oui | Tableau, vide autorisé |
| target_version | string/null | non | Version cible |
| created_at / updated_at | ISO-8601 | oui | UTC recommandé |
| evidence | Evidence[] | oui | Tableau, vide autorisé |
| decision_id | string/null | non | Décision associée |

## 2. Dependency

`{ target_id, type, required, rationale }`

Types : `BLOCKS`, `REQUIRES`, `INTERFACE_WITH`, `INFORMS`. `target_id` doit pointer vers un identifiant existant ou être marqué comme externe avec référence.

## 3. Asset

Champs minimaux : `id`, `name`, `asset_type`, `bureau`, `version`, `status`, `source`, `license`, `format`, `dimensions`, `units`, `scale`, `pivot`, `dependencies`, `performance_budget`, `repository_path`, `commit_sha`, `evidence`.

Les champs techniques non pertinents sont `N/A` avec motif, jamais silencieusement omis. Un asset tiers doit avoir une provenance et une licence vérifiées avant diffusion.

## 4. Risk

`{ id, title, category, probability, impact, severity, mitigation, owner, status, linked_task_ids, review_date }`

Probabilité et impact : échelle 1–5 avec définition locale stable. Sévérité = produit des deux, sans masquer les risques critiques de sécurité ou de conformité.

## 5. Decision

`{ id, date, subject, options, selected_option, rationale, consequences, approver, status, linked_ids, evidence }`

Une décision en attente porte `status=PENDING`; elle ne doit pas être présentée comme validée.

## 6. Build

`{ build_id, commit_sha, branch, workflow_run, target_platform, engine_version, started_at, completed_at, result, test_summary, artifact_uri, known_issues }`

Ne jamais inventer un identifiant de workflow, un artefact ou un résultat. Les secrets et jetons ne doivent jamais être enregistrés dans ces registres.

## 7. Evidence

`{ evidence_id, kind, uri_or_path, created_at, environment, version, result, reproducibility_notes }`

Types : `COMMIT`, `CI_LOG`, `TEST_REPORT`, `SCREENSHOT`, `VIDEO`, `BUILD`, `REVIEW`, `LICENSE`. Les preuves doivent être accessibles aux personnes chargées de l'audit.

## 8. Conventions

- Dates ISO-8601; UTC recommandé.
- Unités SI lorsque pertinentes.
- Valeurs inconnues : `UNKNOWN`; non applicable : `N/A` + justification.
- Pas de données personnelles sensibles dans les registres.
- Ne pas stocker de secrets, clés API, mots de passe ou données de joueurs.
