# Legacy backend — Cloudflare D1

This directory contains the historical Cloudflare Workers + D1 implementation. It is not the active player API for the current Hostinger migration.

The active runtime now uses:
- PHP API in api/
- Hostinger MySQL schema in database/hostinger-mysql-schema.sql
- Browser adapter in web/src/lib/api.ts

Do not deploy this Worker or apply its D1 migrations as part of the Hostinger setup. The files are retained for audit, rollback planning and possible future migration reference. No active browser runtime should depend on this backend.

The legacy Worker previously used Supabase JWT verification and D1 snapshots. That authentication path has been retired with the move away from Supabase. Do not treat the legacy Worker as production-ready.

The Hostinger implementation is documented in docs/HOSTINGER-MYSQL-DEPLOYMENT.md. The Hostinger API currently creates browser-bound guest identities with a 30-day token and stores player snapshots in MySQL. It is still transitional and not anti-cheat safe: client-authored snapshots can be forged. Account recovery, cross-device linking and server-authoritative economy commands remain required before public launch.
