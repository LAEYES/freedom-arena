# Meshy API integration — Freedom Arena

This integration is isolated under `api/meshy/`. It keeps the API key and administrative credential server-side.

## Version policy

- `MESHY_API_VERSION` defaults to `v1`; accepted values are `v1` and `v2`.
- Image-to-3D and Text-to-Image creation follow this switch. Their v1 payloads are passed through unchanged; v2 requests are strictly validated before an outbound call.
- Text-to-Motion and Video-to-Motion creation follow this switch and use documented stable request schemas. Text-to-Motion explicitly selects `swift` for EU compatibility.
- Task reads always use the unified v2 task routes, regardless of the create-version switch.
- Text-to-3D creation remains on its documented v2-only route.
- Creative Lab remains pinned to v1.
- No automatic fallback or retry is performed for create calls.

## Server configuration

Set these as private Hostinger environment variables, not in browser code or committed files:

- `MESHY_API_KEY`: Meshy API key.
- `MESHY_ADMIN_TOKEN`: separate random secret of at least 32 characters. Trusted server callers send it in `X-Meshy-Admin-Token`.
- `MESHY_API_VERSION`: optional; defaults to `v1`.
- `MESHY_STORAGE_DIR`: optional absolute path outside `public_html`, for example `/home/ACCOUNT/private/freedom-arena/meshy`.

The API rejects Meshy routes without the administrative token. Player guest-session bearer tokens do not grant Meshy access. The Meshy routes are not enabled for browser CORS.

## Implemented routes

All routes below are server-to-server and require `X-Meshy-Admin-Token`.

| Method and route | Behavior |
|---|---|
| `GET /api/meshy/tasks` | List tasks using `GET /openapi/v2/tasks`; accepts `type`, `page_num`, `page_size`, `sort_by`. |
| `GET /api/meshy/tasks/{id}` | Read a task using `GET /openapi/v2/tasks/{id}`. |
| `GET /api/meshy/animations/library` | Read the v2 animation catalogue; supports `search`, `category`, `sub_category`, and comma-separated `action_ids` (up to 200). |
| `POST /api/meshy/tasks/image-to-3d` | Create an Image-to-3D task using the configured create version. |\n| `POST /api/meshy/tasks/text-to-image` | Create a Text-to-Image task using the configured create version. |
| `POST /api/meshy/tasks/text-to-motion` | Create a Text-to-Motion task; defaults to `mode: swift` for EU availability. |
| `POST /api/meshy/tasks/video-to-motion` | Create a Video-to-Motion task from a public HTTP(S) video URL or base64 video data URI. |
| `POST /api/meshy/tasks/multi-image-to-3d` | Create a Multi-Image-to-3D task using the configured create version. |
| `POST /api/meshy/tasks/retexture` | Create a Retexture task using the configured create version. |
| `POST /api/meshy/tasks/rigging` | Create a Rigging task using the configured create version. |
| `POST /api/meshy/tasks/animations` | Create an Animation task using the configured create version. |
| `POST /api/meshy/tasks/remesh` | Create a Remesh task using the configured create version. |
| `POST /api/meshy/tasks/resize` | Create a Resize task using the configured create version. |
| `POST /api/meshy/tasks/convert` | Create a Convert task using the configured create version. |

The create routes accept JSON objects. Endpoint-specific validators reject unknown fields, validate documented input constraints and enforce required inputs. Motion request schemas are validated for both API versions. Text-to-Image validates the documented model IDs, prompt, aspect ratios, pose modes, and multi-view conflicts. The v2 `background` field defaults to `transparent`; `remove_background` is rejected in v2, while v1 requests retain it unchanged. The v2 task returns generated PNG URLs under `output.image_urls`. Multi-Image accepts one to four `image_urls` or a successful Text-to-Image/Image-to-Image `input_task_id`. Retexture requires exactly one model source (`input_task_id` or `model_url`), exactly one style input (`texture_prompt`, `texture_image_url`, or `multiview_image_urls`), and an explicit `texture_model`. Rigging validates the model source, biped/quadruped mode, height, supported skeleton templates and finger-bone constraints; v2 deliberately rejects the removed `texture_image_url` parameter. Animation requires one successful rig task and exactly one selector (`action_id`, `action_ids`, or `motion_task_id`), and validates merged action counts and post-processing settings. Text-to-Motion accepts prompts up to 400 characters and durations from 2 to 10 seconds in 0.5-second increments; this deployment forces `swift` because Meshy's `prime` mode is unavailable in the EU. Video-to-Motion accepts public HTTP(S) URLs or base64 `video/*` / `application/octet-stream` data URIs up to 200 MB decoded; Meshy validates codecs, frame rate, duration (2–60 seconds) and resolution upstream. The video route allows a JSON body up to 280 MB to accommodate base64 expansion. The animation library reader uses the free v2 catalogue endpoint and does not create tasks or consume credits. Remesh accepts only its documented v2 fields; the removed `resize_height`, `resize_longest_side`, `origin_at`, `auto_size`, `convert_format_only`, and `alpha_thumbnail` fields are rejected. Resize accepts the documented size/origin operations, including `origin_at` alone. Convert requires a non-empty `target_formats` array. The migration reference does not specify all enum/value constraints for these transform fields, so those are left to Meshy's API validation rather than guessed locally. The v2 Multi-Image API ignores texture options when `should_texture` is false; its validator preserves that behavior. Neither route silently rewrites legacy v1 fields.

Example v2 request:

```json
{
  "image_url": "https://example.invalid/character.png",
  "ai_model": "meshy-7.5",
  "should_texture": true,
  "texture_model": "meshy-7",
  "target_formats": ["glb", "fbx"]
}
```

A successful create returns HTTP 202 and the task ID. If `MESHY_STORAGE_DIR` is configured, the raw create response is stored with its source API version. If storage fails after Meshy accepted the task, the API still returns the task ID and a storage warning to prevent a blind duplicate create.

## Transport and storage

- Outbound HTTP is restricted to HTTPS on `api.meshy.ai`.
- TLS peer and hostname verification are enabled; redirects are disabled.
- Connection and total timeouts are bounded; create requests are never retried.
- JSON task records are stored outside the public web root with restrictive directory/file permissions.
- The bootstrap only loads classes; it does not make network or database calls.

## Remaining work

- Add and test Image-to-Image if it is later approved for project scope.
- Complete endpoint-specific v2 schemas and explicit legacy parameter conversions where the project needs them.
- Implement webhook receiver only after documented sender authentication is available; `Meshy-Webhook-Version` identifies payload format and is not sender authentication.
- Add v1/v2 fixtures for all supported task families and execute the PHP test suite on the target runtime.
- Configure private Hostinger secrets and storage only after review; no deployment has been performed.

## Tests

Run from the repository root (the `Meshy PHP tests` GitHub Actions workflow runs the same lint and mocked test suite on pushes and pull requests touching this integration):

```bash
php api/meshy/tests/run.php
```

Tests use mock transports and local temporary storage. They must not call Meshy or consume credits.

## Deprecation note

Meshy's current documentation says the `meshy-7` 3D-generation model retires on 2026-12-31, while it remains available as a texture model. New Image-to-3D configurations should use a currently supported geometry model such as `meshy-7.5` or `meshy-7.1`, subject to project validation.
