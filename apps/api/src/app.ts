import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import type { Pool } from "pg";
import { IdentityNotProvisionedError, InvalidTokenError } from "./auth.js";
import { canCreateTask, canReadWorkspace } from "./permissions.js";
import { createTaskSchema, listTasksQuerySchema, taskParamsSchema } from "./schemas.js";
import type { Membership, Principal, TokenVerifier } from "./types.js";

export interface AppDependencies {
  pool: Pool;
  tokenVerifier: TokenVerifier;
  logger?: boolean;
  corsOrigins?: string[];
}

declare module "fastify" {
  interface FastifyRequest {
    principal: Principal | null;
  }
}

async function loadMembership(
  pool: Pool,
  workspaceId: string,
  userId: string,
): Promise<Membership | null> {
  const result = await pool.query<{
    workspace_id: string;
    user_id: string;
    role: Membership["role"];
    office_code: string | null;
  }>(
    `select workspace_id, user_id, role, office_code
       from public.fa_workspace_memberships
      where workspace_id = $1 and user_id = $2
      limit 1`,
    [workspaceId, userId],
  );
  const row = result.rows[0];
  return row
    ? { workspaceId: row.workspace_id, userId: row.user_id, role: row.role, officeCode: row.office_code }
    : null;
}

export function buildApp(deps: AppDependencies): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? true });
  app.register(cors, {
    origin: deps.corsOrigins ?? false,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["authorization", "content-type"],
  });
  app.decorateRequest("principal", null);

  app.addHook("preHandler", async (request, reply) => {
    if (request.url === "/health" || request.url === "/ready") return;
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith("Bearer ")) {
      reply.code(401).send({ error: "UNAUTHENTICATED", message: "Bearer token required" });
      return;
    }
    try {
      request.principal = await deps.tokenVerifier.verify(authorization.slice(7));
    } catch (error) {
      if (error instanceof InvalidTokenError) {
        reply.code(401).send({ error: "INVALID_TOKEN", message: "Token invalid or expired" });
        return;
      }
      if (error instanceof IdentityNotProvisionedError) {
        reply.code(403).send({ error: "IDENTITY_NOT_PROVISIONED" });
        return;
      }
      request.log.error({ err: error }, "identity verification service failed");
      reply.code(503).send({ error: "AUTHENTICATION_UNAVAILABLE" });
      return;
    }
  });

  app.get("/health", async () => ({ status: "ok", service: "freedom-arena-api" }));

  app.get("/ready", async (_request, reply) => {
    try {
      await deps.pool.query("select 1");
      return { status: "ready", database: "reachable" };
    } catch (error) {
      app.log.error({ err: error }, "readiness check failed");
      return reply.code(503).send({ status: "not_ready", database: "unavailable" });
    }
  });

  app.get("/api/v1/workspaces/:workspaceId/tasks", async (request, reply) => {
    const params = taskParamsSchema.safeParse(request.params);
    const query = listTasksQuerySchema.safeParse(request.query);
    if (!params.success || !query.success) {
      return reply.code(400).send({ error: "VALIDATION_ERROR" });
    }
    const principal = request.principal;
    if (!principal) return reply.code(401).send({ error: "UNAUTHENTICATED" });
    const membership = await loadMembership(deps.pool, params.data.workspaceId, principal.id);
    if (!canReadWorkspace(membership)) return reply.code(404).send({ error: "WORKSPACE_NOT_FOUND" });

    const filters: string[] = ["workspace_id = $1"];
    const values: unknown[] = [params.data.workspaceId];
    if (query.data.status) {
      values.push(query.data.status);
      filters.push(`status = $${values.length}`);
    }
    if (query.data.officeCode) {
      values.push(query.data.officeCode);
      filters.push(`office_code = $${values.length}`);
    }
    values.push(query.data.limit, query.data.offset);
    const result = await deps.pool.query(
      `select id, task_key, title, description, office_code, priority, status,
              acceptance_criteria, target_version, blocked_reason, created_at, updated_at
         from public.fa_tasks
        where ${filters.join(" and ")}
        order by created_at desc
        limit $${values.length - 1} offset $${values.length}`,
      values,
    );
    return { data: result.rows, pagination: { limit: query.data.limit, offset: query.data.offset } };
  });

  app.post("/api/v1/workspaces/:workspaceId/tasks", async (request, reply) => {
    const params = taskParamsSchema.safeParse(request.params);
    const body = createTaskSchema.safeParse(request.body);
    if (!params.success || !body.success) {
      return reply.code(400).send({ error: "VALIDATION_ERROR", details: body.success ? undefined : body.error.flatten() });
    }
    const principal = request.principal;
    if (!principal) return reply.code(401).send({ error: "UNAUTHENTICATED" });
    const membership = await loadMembership(deps.pool, params.data.workspaceId, principal.id);
    if (!canCreateTask(membership, body.data.officeCode)) {
      return reply.code(403).send({ error: "FORBIDDEN", message: "Insufficient workspace or office permissions" });
    }

    try {
      const result = await deps.pool.query(
        `insert into public.fa_tasks
          (workspace_id, task_key, title, description, office_code, priority,
           acceptance_criteria, created_by)
         values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
         returning id, task_key, title, office_code, priority, status, created_at`,
        [
          params.data.workspaceId,
          body.data.taskKey,
          body.data.title,
          body.data.description,
          body.data.officeCode,
          body.data.priority,
          JSON.stringify(body.data.acceptanceCriteria),
          principal.id,
        ],
      );
      return reply.code(201).send({ data: result.rows[0] });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        return reply.code(409).send({ error: "TASK_KEY_CONFLICT" });
      }
      request.log.error({ err: error }, "task creation failed");
      return reply.code(500).send({ error: "INTERNAL_ERROR" });
    }
  });

  return app;
}
