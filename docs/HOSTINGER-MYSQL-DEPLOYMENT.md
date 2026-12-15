# Hostinger MySQL deployment — active architecture

This document describes the active Freedom Arena persistence target. Supabase is not used by the active runtime; the former Cloudflare D1 setup is legacy.

## Target verified on Hostinger

- Public domain: https://freedom-arena.fr
- Static React/Vite client: /home/u700346517/domains/freedom-arena.fr/public_html/
- PHP API: /home/u700346517/domains/freedom-arena.fr/public_html/api/
- MySQL host: srv1582.hstgr.io
- Database: u700346517_FFA
- Database user: u700346517_ADMIN
- PHP 8.3 and PDO MySQL are available on the Hostinger account.

The deployment workflow uploads the web build to /public_html/ and the PHP API to /public_html/api/. It does not deploy to a /freedom-arena/ subdirectory. Do not modify the separate energieuniverse.com site.

## Provisioning — still required

1. In Hostinger hPanel, verify that the dedicated database and user above exist and that the user is assigned to the database with the required privileges.
2. Import database/hostinger-mysql-schema.sql into u700346517_FFA using phpMyAdmin. The import has not been confirmed.
3. Create /home/u700346517/domains/freedom-arena.fr/public_html/api/config.local.php directly on Hostinger. This file is ignored by Git and excluded from FTP uploads. Use this exact structure, entering the password privately in Hostinger (never in Git or chat):

```php
<?php
return [
    'DB_HOST' => 'srv1582.hstgr.io',
    'DB_NAME' => 'u700346517_FFA',
    'DB_USER' => 'u700346517_ADMIN',
    'DB_PASSWORD' => 'SET_PRIVATELY_IN_HOSTINGER',
    'APP_ORIGIN' => 'https://freedom-arena.fr',
];
```

The placeholder must be replaced with the actual database password in the Hostinger file editor or SSH. Do not commit this file.

## Verification

After the schema import and private config are in place, test:

- https://freedom-arena.fr/api/health

Expected response: JSON with ok=true and database=connected. If it returns 503, inspect the Hostinger PHP error log and verify PDO MySQL and the config values. The API upload workflow is intentionally gated until the GitHub Actions repository variable HOSTINGER_API_READY is set to true.

## Player API

- POST /api/auth/guest creates a server-generated guest identity and bearer token.
- GET /api/player reads the player state belonging to that token.
- POST /api/player writes the player state belonging to that token.

Guest tokens expire after 30 days and are stored in browser localStorage. Account registration, recovery and multi-device account linking are not implemented.

## Security limitations

The current player save endpoint accepts a complete snapshot authored by the client. A bearer token prevents selecting another player ID but does not prevent a player from forging inventory, XP, position or rewards. This is not anti-cheat safe. Real trades and valuable economy operations must remain disabled until server-side commands, idempotency, revisions and atomic MySQL transactions are implemented.

There is no confirmed real-time multiplayer presence transport yet. The current realtime adapter is a no-op.

## Deployment behavior

GitHub Actions builds the client, checks PHP syntax and uploads the client on pushes to main. The API upload is gated by HOSTINGER_API_READY=true. The workflow does not create the database, import SQL, upload config.local.php, or perform a player-data migration. Cloudflare D1/Worker automatic deployment is disabled because it is legacy.
