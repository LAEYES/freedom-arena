# EC — Economy Design

**ID :** FA-EC-WF-001 · **Version :** 1.0.0 · **Statut :** à valider

## Mission
Concevoir et équilibrer l'économie pilotée par les joueurs : monnaies, ressources, collecte, fabrication, échanges, marché, récompenses, sinks et progression économique.

## Procédure
1. Cartographier toutes les sources et sorties de chaque ressource.
2. Définir unités, raretés, limites, règles de transfert et contrôles serveur.
3. Modéliser les boucles collecte → transformation → consommation → échange.
4. Simuler scénarios de population, activité, concentration et inflation.
5. Évaluer arbitrages, exploitabilité, bots, duplication et collusion.
6. Définir journaux d'audit, limites de transaction et mécanismes de reprise.
7. Tester avec données synthétiques puis environnement contrôlé.
8. Surveiller indicateurs : volumes, prix, concentration, vélocité, création/destruction.
9. Ajuster par versions et documenter les impacts pour les joueurs.

## Livrables
Economy Design Document, resource flow map, tables de coûts, modèles de simulation, règles de marché, tableau d'indicateurs et plan anti-abus.

## Critères d'acceptation
Sources/sinks identifiés; conservation et création monétaire explicites; transactions atomiques; règles vérifiées côté serveur; simulations reproductibles; risques d'exploitation traités.

## Garde-fou
Aucune promesse de stabilité des prix sans observation réelle. Les changements économiques doivent être annoncés, versionnés et évalués sur leurs effets distributifs.
