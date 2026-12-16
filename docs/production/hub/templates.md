# FA-HUB — Modèles opérationnels

**Version :** 1.0.0 — modèles à copier dans les issues ou fiches de production.

## 1. Fiche de tâche

```yaml
id: FA-XX-DOMAIN-001
title: ""
bureau: ""
requester: ""
owner: UNASSIGNED
priority: P2
status: PROPOSED
description: ""
scope_in: []
scope_out: []
acceptance_criteria: []
dependencies: []
risks: []
target_version: null
evidence: []
created_at: YYYY-MM-DDThh:mm:ssZ
updated_at: YYYY-MM-DDThh:mm:ssZ
```

## 2. Fiche d'asset

```yaml
id: FA_ENV_EXAMPLE_v1.0.0
name: ""
asset_type: ENV
bureau: WD
version: 1.0.0
status: PROPOSED
source: ""
license: UNKNOWN
format: ""
dimensions: N/A
units: N/A
scale: N/A
pivot: N/A
dependencies: []
performance_budget:
  gpu_memory_mb: N/A
  triangles: N/A
  draw_calls: N/A
repository_path: ""
commit_sha: null
evidence: []
```

## 3. Rapport de production

```yaml
report_id: FA-REPORT-YYYY-MM-DD
period: ""
generated_at: YYYY-MM-DDThh:mm:ssZ
summary: ""
completed: []
in_progress: []
blocked: []
verified: []
accepted: []
risks: []
decisions_pending: []
builds:
  passed: []
  failed: []
metrics:
  denominator: ""
  period: ""
  method: ""
next_actions: []
```

## 4. Journal de décision

```yaml
id: FA-DEC-001
date: YYYY-MM-DD
subject: ""
options: []
selected_option: null
rationale: ""
consequences: []
approver: PENDING
status: PENDING
linked_ids: []
evidence: []
```

## 5. Revue QA

| Contrôle | Résultat | Preuve | Commentaire |
|---|---|---|---|
| Brief et critères | PASS/FAIL/N/A | Référence | |
| Fonctionnement gameplay | PASS/FAIL/N/A | Référence | |
| Compatibilité moteur | PASS/FAIL/N/A | Référence | |
| Budget performance | PASS/FAIL/N/A | Mesure | |
| Régression | PASS/FAIL/N/A | Log/test | |
| Licence/provenance | PASS/FAIL/N/A | Référence | |
| Documentation | PASS/FAIL/N/A | Référence | |

## 6. Règle de reporting

Un rapport indique toujours sa période, son périmètre, sa source, son heure de génération et les données manquantes. Les tâches sans preuve ne sont pas comptées comme vérifiées. Les tâches sans approbateur ne sont pas comptées comme acceptées.
