# Freedom Arena — portail de présentation

Cette page PHP est publiée dans le sous-répertoire `/presentation/` du site, sans remplacer le client de jeu servi à la racine.

## Publication
Vite copie automatiquement le contenu de `web/public/` vers `web/dist/` pendant le build. Les fichiers de ce répertoire sont donc transmis par le workflow Hostinger avec le reste du client web.

URL attendue : `https://freedom-arena.fr/presentation/`

## Fichiers
- `index.php` : page de présentation.
- `assets/css/site.css` : styles responsives.
- `assets/js/site.js` : navigation mobile accessible.

La page ne requiert aucune base de données ni variable d'environnement côté client. Elle ne remplace pas le jeu et ne déclare pas comme livrées les fonctions encore en développement.