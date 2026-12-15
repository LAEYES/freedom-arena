export interface MeshyEnv {
  MESHY_API_KEY?: string;
  MESHY_ASSETS: R2Bucket;
}

export interface MeshyTask {
  id: string;
  status: "PENDING" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED" | "CANCELED";
  progress?: number;
  task_error?: { message?: string; type?: string; code?: string } | null;
  output?: { model_urls?: Record<string, string | undefined> | null } | null;
}

const API = "https://api.meshy.ai/openapi/v2";
const MAX_GLB_BYTES = 100 * 1024 * 1024;
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), { status, headers: JSON_HEADERS });
}

function authHeaders(env: MeshyEnv, contentType = false): HeadersInit {
  if (!env.MESHY_API_KEY) throw new Error("Meshy provider is not configured");
  return {
    authorization: `Bearer ${env.MESHY_API_KEY}`,
    ...(contentType ? { "content-type": "application/json" } : {}),
  };
}

function isTaskIdValid(id: string): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/.test(id);
}

async function meshyRequest(path: string, env: MeshyEnv, init?: RequestInit): Promise<Response> {
  const headers = new Headers(authHeaders(env, init?.method === "POST"));
  if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
  return fetch(`${API}${path}`, { ...init, headers });
}

export async function createTextTo3D(request: Request, env: MeshyEnv): Promise<Response> {
  if (!env.MESHY_API_KEY) return jsonError("Meshy provider is not configured", 503);
  const input = await request.json().catch(() => null);
  if (!input || typeof input !== "object" || Array.isArray(input)) return jsonError("Expected a JSON object", 400);

  const payload = input as Record<string, unknown>;
  if (typeof payload.prompt !== "string" || !payload.prompt.trim() || payload.prompt.length > 2000) {
    return jsonError("prompt must contain 1 to 2000 characters", 400);
  }
  if (payload.should_texture !== false && (typeof payload.texture_model !== "string" || !payload.texture_model.trim())) {
    return jsonError("texture_model is required when should_texture is enabled", 400);
  }

  // This integration intentionally creates GLB-only tasks. Callers cannot request
  // extra conversions or override the server-side output policy.
  payload.target_formats = ["glb"];

  try {
    const upstream = await meshyRequest("/text-to-3d", { ...env, MESHY_API_KEY: env.MESHY_API_KEY }, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const text = await upstream.text();
    const headers = new Headers(JSON_HEADERS);
    const retryAfter = upstream.headers.get("Retry-After");
    if (retryAfter) headers.set("Retry-After", retryAfter);
    return new Response(text, { status: upstream.status, headers });
  } catch {
    return jsonError("Meshy task creation failed", 502);
  }
}

export async function getMeshyTask(taskId: string, env: MeshyEnv): Promise<Response> {
  if (!isTaskIdValid(taskId)) return jsonError("Invalid task id", 400);
  if (!env.MESHY_API_KEY) return jsonError("Meshy provider is not configured", 503);
  try {
    const upstream = await meshyRequest(`/tasks/${encodeURIComponent(taskId)}`, env);
    const text = await upstream.text();
    const headers = new Headers(JSON_HEADERS);
    const retryAfter = upstream.headers.get("Retry-After");
    if (retryAfter) headers.set("Retry-After", retryAfter);
    return new Response(text, { status: upstream.status, headers });
  } catch {
    return jsonError("Meshy task retrieval failed", 502);
  }
}

export async function downloadMeshyGlb(taskId: string, env: MeshyEnv): Promise<Response> {
  if (!isTaskIdValid(taskId)) return jsonError("Invalid task id", 400);
  if (!env.MESHY_API_KEY) return jsonError("Meshy provider is not configured", 503);

  try {
    const taskResponse = await meshyRequest(`/tasks/${encodeURIComponent(taskId)}`, env);
    if (!taskResponse.ok) return jsonError("Meshy task retrieval failed", taskResponse.status);
    const task = await taskResponse.json() as MeshyTask;
    if (task.status !== "SUCCEEDED") return jsonError(`Task is not complete (${task.status})`, 409);

    const objectKey = `meshy-v2/${taskId}.glb`;
    const stored = await env.MESHY_ASSETS.get(objectKey);
    if (stored) {
      return new Response(stored.body, {
        headers: {
          "content-type": "model/gltf-binary",
          "content-disposition": `attachment; filename="freedom-arena-${taskId}.glb"`,
          "cache-control": "private, no-store",
          "x-asset-storage": "private-r2",
        },
      });
    }

    const glbUrl = task.output?.model_urls?.glb;
    if (!glbUrl) return jsonError("Completed task has no GLB output", 404);
    const parsedUrl = new URL(glbUrl);
    const hostAllowed = parsedUrl.hostname === "meshy.ai" || parsedUrl.hostname.endsWith(".meshy.ai");
    if (parsedUrl.protocol !== "https:" || !hostAllowed || parsedUrl.username || parsedUrl.password) {
      return jsonError("Unexpected GLB download URL", 502);
    }

    const assetResponse = await fetch(parsedUrl.toString(), { redirect: "error" });
    if (!assetResponse.ok) return jsonError(`GLB download failed (${assetResponse.status})`, 502);
    const declaredLength = Number(assetResponse.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_GLB_BYTES) return jsonError("GLB exceeds 100 MiB limit", 413);
    if (!assetResponse.body) return jsonError("GLB response has no body", 502);

    const reader = assetResponse.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_GLB_BYTES) {
        await reader.cancel();
        return jsonError("GLB exceeds 100 MiB limit", 413);
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    if (bytes.length < 4 || bytes[0] !== 0x67 || bytes[1] !== 0x6c || bytes[2] !== 0x54 || bytes[3] !== 0x46) {
      return jsonError("Downloaded asset is not a valid GLB payload", 502);
    }

    await env.MESHY_ASSETS.put(objectKey, bytes, {
      httpMetadata: { contentType: "model/gltf-binary" },
      customMetadata: { taskId, provider: "meshy-v2" },
    });

    return new Response(bytes, {
      headers: {
        "content-type": "model/gltf-binary",
        "content-disposition": `attachment; filename="freedom-arena-${taskId}.glb"`,
        "cache-control": "private, no-store",
        "x-asset-storage": "private-r2",
      },
    });
  } catch {
    return jsonError("GLB retrieval or private storage failed", 502);
  }
}


/** Serve an already-persisted GLB from private R2 without contacting Meshy. */
export async function getStoredMeshyAsset(taskId: string, env: MeshyEnv): Promise<Response> {
  if (!isTaskIdValid(taskId)) return jsonError("Invalid asset id", 400);
  try {
    const stored = await env.MESHY_ASSETS.get(`meshy-v2/${taskId}.glb`);
    if (!stored) return jsonError("Asset not found", 404);
    return new Response(stored.body, {
      headers: {
        "content-type": "model/gltf-binary",
        "content-disposition": `attachment; filename="freedom-arena-${taskId}.glb"`,
        "cache-control": "private, no-store",
        "x-asset-storage": "private-r2",
      },
    });
  } catch {
    return jsonError("Private asset retrieval failed", 502);
  }
}
