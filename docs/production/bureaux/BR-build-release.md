# BR — Build, Release & Delivery

**ID :** FA-BR-WF-001 · **Version :** 1.0.0 · **Statut :** à valider

## Mission
Assurer la reproductibilité des builds, la qualité des livraisons, la traçabilité des versions, les déploiements contrôlés et la capacité de retour arrière.

## Procédure
1. Définir branches, conventions de commit, tags, versions et politique de revue.
2. Verrouiller versions runtime/outils et dépendances; produire des builds reproductibles.
3. Exécuter lint, tests unitaires, intégration, sécurité et build sur CI.
4. Générer artefacts, checksums, SBOM si applicable et métadonnées de provenance.
5. Déployer d'abord en environnement de validation; exécuter smoke tests.
6. Contrôler migrations, variables, secrets, permissions et sauvegardes.
7. Déployer par étapes avec health checks et observabilité.
8. Définir critères d'arrêt, rollback et restauration.
9. Publier release notes, statut, artefacts et preuves de validation.

## Livrables
Release checklist, pipeline CI/CD, build manifest, version notes, SBOM si applicable, rapports de tests, runbook de déploiement et rollback.

## Critères d'acceptation
Build identifiable et reproductible; tests obligatoires passés; artefacts intègres; secrets hors dépôt; déploiement contrôlé; restauration vérifiée; responsable de validation identifié.

## Règle
Un workflow CI configuré ne signifie pas que son dernier run est vert. Toute affirmation de réussite doit citer le run, le commit et les résultats observés.
