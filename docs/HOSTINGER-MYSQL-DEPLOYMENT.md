# Hostinger MySQL deployment — active architecture

This document supersedes the older Supabase/Cloudflare D1 player-persistence setup for the active Freedom Arena runtime.

## Target
- Static React/Vite client hosted at /public_html/freedom-arena/
- PHP 8.2+ API at /public_html/freedom-arena/api/
- MySQL/InnoDB database on Hostinger
- PDO prepared statements
- Cloudflare Access reserved for private administration only

## Provisioning
Create a dedicated MySQL database and user in Hostinger hPanel. Import database/hostinger-mysql-schema.sql through phpMyAdmin.

Create api/config.local.php directly on Hostinger. This file is ignored by Git and is not uploaded by the deployment workflow. It must return an array with DB_HOST, DB_NAME, DB_USER, DB_PASSWORD and APP_ORIGIN. APP_ORIGIN must be the exact public game origin, for example https://energieuniverse.com.

Do not send credentials in chat or commit them to the repository.

## Verification
After deploying the API and configuring the database, request:
https://energieuniverse.com/freedom-arena/api/health

Expected result: JSON with ok=true and database=connected. If the endpoint returns 503, inspect the Hostinger PHP error log and verify PDO MySQL is enabled and the local config values match hPanel.

## Player API
- POST /api/auth/guest creates a server-generated guest identity and bearer token.
- GET /api/player reads the player state belonging to that token.
- POST /api/player writes the player state belonging to that token.

The browser does not submit a trusted player ID. The server generates the player identity and stores only a SHA-256 hash of the bearer token.

Guest tokens currently expire after 30 days. They are stored in browser localStorage and are not yet recoverable on another device. Account registration, recovery and account linking are not implemented. This must be completed before public MMO launch.

## Important security limitation
The player save endpoint currently accepts a complete snapshot authored by the client. A bearer token prevents one browser from selecting another player ID, but it does not prevent the authenticated player from forging inventory, XP, position or rewards. The endpoint is not anti-cheat safe. Real trades and valuable economy operations must remain disabled until server-side commands, idempotency, revisions and atomic MySQL transactions are implemented.

## Deployment behavior
The GitHub workflow builds the web client, lints PHP and uploads the client and API to Hostinger on pushes to main. Pull requests run validation only. The workflow does not create the MySQL database, import SQL, upload config.local.php, or perform a production migration.

The PR remains draft. No deployment, database import or production migration is claimed.
