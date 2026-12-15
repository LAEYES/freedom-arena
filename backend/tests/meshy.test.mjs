import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { createTextTo3D, downloadMeshyGlb, getMeshyTask, getStoredMeshyAsset } from "../meshy.ts";

const originalFetch = globalThis.fetch;
const assets = new Map();
const bucket = {
  async get(key) {
    const bytes = assets.get(key);
    return bytes ? { body: new Response(bytes).body } : null;
  },
  async put(key, value) {
    assets.set(key, new Uint8Array(value));
  },
};
const env = { MESHY_API_KEY: "fixture-key-not-real", MESHY_ASSETS: bucket };

afterEach(() => {
  globalThis.fetch = originalFetch;
  assets.clear();
});

test("createTextTo3D forces GLB output and relays Retry-After", async () => {
  let sent;
  globalThis.fetch = async (url, init) => {
    sent = { url: String(url), body: JSON.parse(init.body), authorization: new Headers(init.headers).get("authorization") };
    return new Response(JSON.stringify({ id: "task-123", status: "PENDING" }), {
      status: 200, headers: { "Retry-After": "7", "content-type": "application/json" },
    });
  };
  const response = await createTextTo3D(new Request("https://worker.test/meshy/text-to-3d", {
    method: "POST",
    body: JSON.stringify({ prompt: "A brass astrolabe", texture_model: "meshy-7", target_formats: ["obj", "fbx"] }),
  }), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Retry-After"), "7");
  assert.equal(sent.url, "https://api.meshy.ai/openapi/v2/text-to-3d");
  assert.deepEqual(sent.body.target_formats, ["glb"]);
  assert.equal(sent.authorization, "Bearer fixture-key-not-real");
});

test("getMeshyTask uses the unified v2 task route and preserves Retry-After", async () => {
  let requested;
  globalThis.fetch = async (url) => {
    requested = String(url);
    return new Response(JSON.stringify({ id: "task-123", status: "IN_PROGRESS", progress: 42 }), {
      status: 200, headers: { "Retry-After": "3", "content-type": "application/json" },
    });
  };
  const response = await getMeshyTask("task-123", env);
  assert.equal(requested, "https://api.meshy.ai/openapi/v2/tasks/task-123");
  assert.equal(response.headers.get("Retry-After"), "3");
  assert.equal((await response.json()).progress, 42);
});

test("downloadMeshyGlb stores the completed GLB in private R2", async () => {
  const calls = [];
  const bytes = new Uint8Array([0x67, 0x6c, 0x54, 0x46]);
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).startsWith("https://api.meshy.ai/")) {
      return new Response(JSON.stringify({
        id: "task-123", status: "SUCCEEDED",
        output: { model_urls: { glb: "https://assets.meshy.ai/task-123.glb" } },
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response(bytes, { status: 200, headers: { "content-length": String(bytes.length) } });
  };
  const response = await downloadMeshyGlb("task-123", env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-asset-storage"), "private-r2");
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [...bytes]);
  assert.deepEqual([...assets.get("meshy-v2/task-123.glb")], [...bytes]);
  assert.equal(calls.length, 2);
});

test("downloadMeshyGlb refuses unfinished tasks and untrusted hosts", async () => {
  globalThis.fetch = async (url) => {
    if (String(url).startsWith("https://api.meshy.ai/")) {
      return new Response(JSON.stringify({
        id: "task-123", status: "SUCCEEDED",
        output: { model_urls: { glb: "https://attacker.example/file.glb" } },
      }), { status: 200 });
    }
    throw new Error("Untrusted URL must not be fetched");
  };
  const response = await downloadMeshyGlb("task-123", env);
  assert.equal(response.status, 502);
});

test("task identifiers are validated before upstream requests", async () => {
  globalThis.fetch = async () => { throw new Error("Unexpected upstream request"); };
  const response = await getMeshyTask("../escape", env);
  assert.equal(response.status, 400);
});


test("getStoredMeshyAsset serves private R2 data without a Meshy network call", async () => {
  const bytes = new Uint8Array([0x67, 0x6c, 0x54, 0x46]);
  assets.set("meshy-v2/task-456.glb", bytes);
  globalThis.fetch = async () => { throw new Error("Stored asset route must not call Meshy"); };
  const response = await getStoredMeshyAsset("task-456", env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-asset-storage"), "private-r2");
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [...bytes]);
});
