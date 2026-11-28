import { afterEach, describe, expect, it, vi } from "vitest";
import type { Pool } from "pg";
import { buildApp } from "../src/app.js";

const userId = "00000000-0000-4000-8000-000000000002";
const workspaceId = "00000000-0000-4000-8000-000000000001";
const tokenVerifier = { verify: vi.fn(async () => ({ id: userId, issuer: "https://issuer.test", subject: "opaque-subject" })) };

function fakePool(rows: unknown[][]) {
  const query = vi.fn(async () => ({ rows: rows.shift() ?? [] }));
  return { query } as unknown as Pool & { query: ReturnType<typeof vi.fn> };
}

afterEach(() => vi.clearAllMocks());

describe("Production Hub task API", () => {
  it("returns 401 when the bearer token is missing", async () => {
    const app = buildApp({ pool: fakePool([]), tokenVerifier, logger: false });
    const response = await app.inject({ method: "GET", url: `/api/v1/workspaces/${workspaceId}/tasks` });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("hides workspaces from users without a membership", async () => {
    const app = buildApp({ pool: fakePool([[]]), tokenVerifier, logger: false });
    const response = await app.inject({
      method: "GET",
      url: `/api/v1/workspaces/${workspaceId}/tasks`,
      headers: { authorization: "Bearer test-token" },
    });
    expect(response.statusCode).toBe(404);
    await app.close();
  });

  it("rejects office-lead task creation outside their office", async () => {
    const pool = fakePool([[
      { workspace_id: workspaceId, user_id: userId, role: "office_lead", office_code: "DA" },
    ]]);
    const app = buildApp({ pool, tokenVerifier, logger: false });
    const response = await app.inject({
      method: "POST",
      url: `/api/v1/workspaces/${workspaceId}/tasks`,
      headers: { authorization: "Bearer test-token" },
      payload: {
        taskKey: "TA-001",
        title: "Create a test asset",
        officeCode: "TA",
        priority: "P2",
      },
    });
    expect(response.statusCode).toBe(403);
    expect(pool.query).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it("creates a task for an authorized producer", async () => {
    const pool = fakePool([
      [{ workspace_id: workspaceId, user_id: userId, role: "producer", office_code: null }],
      [{ id: "task-1", task_key: "DA-002", title: "Create a biome asset", office_code: "DA", priority: "P2", status: "PROPOSED" }],
    ]);
    const app = buildApp({ pool, tokenVerifier, logger: false });
    const response = await app.inject({
      method: "POST",
      url: `/api/v1/workspaces/${workspaceId}/tasks`,
      headers: { authorization: "Bearer test-token" },
      payload: {
        taskKey: "DA-002",
        title: "Create a biome asset",
        officeCode: "DA",
      },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ data: { task_key: "DA-002", status: "PROPOSED" } });
    expect(pool.query).toHaveBeenCalledTimes(2);
    await app.close();
  });

  it("checks database readiness without authentication", async () => {
    const app = buildApp({ pool: fakePool([[{ "?column?": 1 }]]), tokenVerifier, logger: false });
    const response = await app.inject({ method: "GET", url: "/ready" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: "ready", database: "reachable" });
    await app.close();
  });

  it("serves health without authentication", async () => {
    const app = buildApp({ pool: fakePool([]), tokenVerifier, logger: false });
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: "ok" });
    await app.close();
  });
});
