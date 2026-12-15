# Freedom Arena — API privée et intégration Meshy v2

Le Worker Cloudflare héberge l'API du jeu et l'adaptateur Meshy v2. **Toutes les routes applicatives sont privées** : le Worker valide un JWT Cloudflare Access avant de traiter une requête. Seule la prérequête CORS `OPTIONS` est traitée sans JWT et uniquement pour l'origine exacte configurée.

## Configuration Cloudflare requise

### 1. Cloudflare Access

Créer une application Access couvrant le hostname complet du Worker. La politique doit autoriser uniquement les identités internes/dev et de préproduction explicitement approuvées.

Le Worker vérifie lui-même la signature RS256 du JWT Access, son issuer, son audience, son expiration et son éventuel `nbf`. Configurer les secrets Worker suivants :

```bash
npx wrangler secret put ACCESS_TEAM_DOMAIN
npx wrangler secret put ACCESS_AUD
npx wrangler secret put APP_ORIGIN
```

- `ACCESS_TEAM_DOMAIN` : domaine d'équipe Cloudflare Access, par exemple `team.cloudflareaccess.com`.
- `ACCESS_AUD` : AUD tag exact de l'application Access.
- `APP_ORIGIN` : origine exacte de l'application privée, schéma et hostname inclus, sans chemin.

Pour les applications web cross-origin, configurer dans Cloudflare Access une exception limitée aux requêtes de prévol CORS `OPTIONS` vers ce Worker. Le Worker ne renvoie les en-têtes CORS que pour `APP_ORIGIN` et n'autorise jamais `*`.

### 2. Clé Meshy

```bash
npx wrangler secret put MESHY_API_KEY
```

La clé doit rester dans les secrets du Worker. Ne jamais la placer dans une variable `VITE_*`, le frontend, les journaux ou Git.

### 3. Stockage R2 privé

Créer manuellement le bucket R2 `freedom-arena-meshy-assets-private`, puis conserver l'accès public désactivé :
- ne pas activer R2.dev ;
- ne pas associer de domaine public ;
- ne pas activer le public bucket access.

Le binding `MESHY_ASSETS` est déclaré dans `wrangler.toml`. Les fichiers sont stockés sous `meshy-v2/<task-id>.glb`, sans URL publique. La taille maximale acceptée est de 100 MiB.

## API Meshy v2

- `POST /meshy/text-to-3d` : crée une tâche via `POST /openapi/v2/text-to-3d`.
- `GET /meshy/tasks/:id` : lit `GET /openapi/v2/tasks/:id` et relaie `Retry-After`.
- `GET /meshy/tasks/:id/glb` : exige `SUCCEEDED`, récupère `output.model_urls.glb`, télécharge puis conserve le GLB dans R2 privé.

La création impose `target_formats: ["glb"]`. Pour une génération texturée, `texture_model` est requis. Aucun fallback automatique v1, aucune nouvelle tentative de création et aucun appel Meshy n'est effectué automatiquement.

Le client TypeScript se trouve dans `web/src/lib/meshy.ts`. Il expose `createTextTo3D`, `getMeshyTask`, `waitForMeshyTask` et `downloadMeshyGlb`. Transmettre `retryAfter` de la création à `waitForMeshyTask` via `initialRetryAfter` afin de respecter le premier délai annoncé par le serveur.

## Contrôles

Depuis `backend/` :

```bash
npm install --no-package-lock
npm run check
npm run test
```

La CI `Backend check` exécute le contrôle TypeScript et les tests simulés sur les pull requests touchant `backend/**`. Les tests n'appellent jamais le service Meshy réel et n'utilisent aucun crédit.

## Limites de sécurité connues

- Cette protection ferme l'accès anonyme au Worker et aux routes de persistance du joueur ; elle ne remplace pas un système d'identité de jeu ni une validation anti-triche par joueur.
- L'accès Access doit aussi protéger le frontend privé. Ne pas exposer une URL de Worker non protégée en parallèle.
- La création Meshy consomme des crédits. Les tests de bout en bout avec Meshy réel doivent être lancés manuellement avec un prompt, un modèle et un budget explicitement approuvés.
- Aucun déploiement n'est déclenché par cette branche. La fusion dans `main` déclencherait le workflow de déploiement existant : ne fusionner qu'après configuration et validation de l'environnement privé.
