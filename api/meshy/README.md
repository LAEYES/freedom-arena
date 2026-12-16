# Meshy API adapter (isolated)

This directory contains the first isolated Meshy v1/v2 building blocks:

- \`JsonTaskStore.php\`: JSON task and webhook-event persistence.
- \`MeshyClient.php\`: version-aware route selection with an injected HTTP transport.
- \`MeshyTaskNormalizer.php\`: conservative v1/v2 task-envelope normalization.
- \`bootstrap.php\`: side-effect-free class loader, required by \`api/index.php\`.
- \`tests/run.php\`: mocked integration smoke tests.

## Configuration contract

- \`MESHY_API_VERSION\` defaults to \`v1\`; supported values are \`v1\` and \`v2\`.
- \`MESHY_API_KEY\` is server-side only.
- \`MESHY_STORAGE_DIR\` must be an absolute writable directory outside \`public_html\`.
- Creative Lab remains pinned to v1.
- Text-to-3D creation and task reads use v2 even while the general default remains v1.
- The HTTP transport is injected explicitly. No live HTTP transport is enabled by the bootstrap.

Example private storage location (adjust to the hosting account):

\`\`\`text
/home/ACCOUNT/private/freedom-arena/meshy
\`\`\`

## Current limits

The classes are loaded by the Hostinger API entry point but no Meshy HTTP endpoint is exposed and no outbound request is made. The admin token gate protects read-only routes `GET /api/meshy/tasks` and `GET /api/meshy/tasks/{id}`. They always use the unified v2 task-read endpoints, independent of the configured create API default. List filters are limited to `type`, `page_num`, `page_size`, and `sort_by`. No create, delete, stream, balance, or usage route is exposed. Per-family create endpoint allowlisting and parameter migration, documented webhook authentication/signature verification, event dispatch, fixture coverage for every task family, and production configuration remain outstanding. Run `php api/meshy/tests/run.php` on the target PHP runtime before deployment. The Meshy migration reference supplied for this project documents the webhook version header but does not specify a sender-authentication signature; do not treat that header as authentication.

Do not expose \`MESHY_API_KEY\` to browser code. Do not place task/event JSON storage under the public web root. Keep v1 as the default until a separately validated cutover.
