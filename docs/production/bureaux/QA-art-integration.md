# QA — Art QA & Integration

**ID :** FA-QA-WF-001 · **Version :** 1.0.0 · **Statut :** à valider

## Mission
Contrôler chaque livrable graphique, son intégration réelle, ses performances et ses régressions. Distinguer systématiquement fichier produit, fichier présent dans le dépôt, asset chargé dans le moteur, test réussi et validation humaine.

## Procédure
1. Vérifier ID, version, format, provenance/licence et complétude de la fiche.
2. Contrôler dimensions, unités, pivots, UV, matériaux, textures, collisions et LOD selon type.
3. Vérifier import moteur et absence d'erreurs ou avertissements bloquants.
4. Vérifier scène/build de référence, caméra, éclairage et contexte gameplay.
5. Exécuter tests fonctionnels : navigation, interaction, animation, UI, réseau selon périmètre.
6. Profiler les métriques convenues et comparer au baseline.
7. Ouvrir défauts avec gravité, reproduction, cause probable, preuve et responsable.
8. Refaire les tests de non-régression après correction.
9. Publier verdict : PASS, PASS_WITH_WAIVER ou FAIL.
10. Obtenir validation humaine explicite avant statut ACCEPTED.

## Gravité
- **Blocker** : build impossible, crash, perte de données, gameplay bloqué.
- **Critical** : lecture ou fonction essentielle gravement dégradée.
- **Major** : défaut important avec contournement.
- **Minor** : défaut localisé sans impact majeur.
- **Trivial** : finition.

## Dossier de preuve
Commit SHA, build ID, version moteur, plateforme, résolution, scène, étapes de reproduction, captures/vidéo, logs, métriques avant/après, résultat et personne ayant validé.

## Critères d'acceptation
Tous les tests obligatoires passent; aucune anomalie blocker/critical ouverte; dérogations approuvées et datées; performances mesurées; rollback possible; documentation mise à jour.

## Règle anti-survalidation
Un commit Git ne prouve pas le rendu. Un rendu isolé ne prouve pas l'intégration. Une intégration ne prouve pas la qualité. Seul le dossier de preuves complet autorise VERIFIED; seule une validation humaine autorise ACCEPTED.