import type { AuthIdentity } from './auth';

interface CraftingEnv { DB: D1Database; }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8' },
});
const validKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9:_-]{16,96}$/.test(value);
const validRecipeId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9-]{2,64}$/.test(value);

type JobRow = {
  job_id: string; recipe_id: string; output_item_id: string; output_quantity: number;
  status: string; started_at: number; ready_at: number; completed_at: number | null;
};

const jobPayload = (job: JobRow) => ({
  jobId: job.job_id, recipeId: job.recipe_id, outputItemId: job.output_item_id,
  outputQuantity: job.output_quantity, status: job.status,
  startedAt: job.started_at, readyAt: job.ready_at, completedAt: job.completed_at,
});

export async function handleCraftingRequest(
  request: Request, env: CraftingEnv, identity: AuthIdentity,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/crafting/')) return null;
  const playerId = identity.subject;

  if (request.method === 'GET' && url.pathname === '/crafting/recipes') {
    try {
      const rows = await env.DB.prepare(`SELECT r.recipe_id AS recipeId,r.display_name AS displayName,
        r.profession_id AS professionId,p.display_name AS professionName,r.required_level AS requiredLevel,
        r.inputs_json AS inputsJson,r.output_item_id AS outputItemId,o.display_name AS outputName,
        r.output_quantity AS outputQuantity,r.craft_seconds AS craftSeconds,
        COALESCE(pp.level,1) AS playerLevel
        FROM crafting_recipe_catalog r
        JOIN profession_catalog p ON p.profession_id=r.profession_id
        JOIN item_catalog o ON o.item_id=r.output_item_id AND o.enabled=1
        LEFT JOIN player_professions pp ON pp.player_id=? AND pp.profession_id=r.profession_id
        ORDER BY r.profession_id,r.required_level,r.recipe_id`)
        .bind(playerId).all<Record<string, unknown>>();
      return json({ recipes: rows.results.map(row => ({
        ...row, inputs: JSON.parse(String(row.inputsJson)), eligible: Number(row.playerLevel) >= Number(row.requiredLevel),
      })) });
    } catch { return json({ error: 'crafting_recipes_unavailable' }, 500); }
  }

  if (request.method === 'POST' && url.pathname === '/crafting/start') {
    const body = await request.json().catch(() => null) as { recipeId?: unknown; idempotencyKey?: unknown } | null;
    if (!body || !validRecipeId(body.recipeId) || !validKey(body.idempotencyKey)) {
      return json({ error: 'invalid_crafting_request' }, 400);
    }
    const { recipeId, idempotencyKey } = body;
    try {
      const prior = await env.DB.prepare(`SELECT job_id,player_id,recipe_id,output_item_id,output_quantity,
        status,started_at,ready_at,completed_at FROM player_crafting_jobs WHERE idempotency_key=?`)
        .bind(idempotencyKey).first<JobRow & { player_id: string }>();
      if (prior) {
        if (prior.player_id !== playerId) return json({ error: 'idempotency_key_conflict' }, 409);
        return json({ job: jobPayload(prior), replayed: true });
      }
      const recipe = await env.DB.prepare('SELECT profession_id FROM crafting_recipe_catalog WHERE recipe_id=?')
        .bind(recipeId).first<{ profession_id: string }>();
      if (!recipe) return json({ error: 'recipe_not_found' }, 404);
      await env.DB.prepare(`INSERT OR IGNORE INTO player_professions(player_id,profession_id,level,experience)
        VALUES(?,?,1,0)`).bind(playerId,recipe.profession_id).run();

      const jobId = crypto.randomUUID();
      const results = await env.DB.batch([
        env.DB.prepare(`INSERT OR IGNORE INTO player_crafting_jobs
          (job_id,idempotency_key,player_id,recipe_id,output_item_id,output_quantity,profession_xp,status,started_at,ready_at)
          SELECT ?,?,?,r.recipe_id,r.output_item_id,r.output_quantity,10+r.required_level,'reserved',
            unixepoch(),unixepoch()+r.craft_seconds
          FROM crafting_recipe_catalog r
          JOIN player_professions pp ON pp.player_id=? AND pp.profession_id=r.profession_id
          WHERE r.recipe_id=? AND pp.level>=r.required_level
            AND NOT EXISTS (
              SELECT 1 FROM json_each(r.inputs_json) input
              LEFT JOIN player_inventory inv ON inv.player_id=? AND inv.item_id=json_extract(input.value,'$.itemId')
              WHERE COALESCE(inv.quantity,0)<CAST(json_extract(input.value,'$.quantity') AS INTEGER)
            )
            AND EXISTS (
              SELECT 1 FROM item_catalog output
              LEFT JOIN player_inventory inv ON inv.player_id=? AND inv.item_id=output.item_id
              WHERE output.item_id=r.output_item_id AND output.enabled=1
                AND COALESCE(inv.quantity,0)+r.output_quantity<=output.stack_limit
            )`)
          .bind(jobId,idempotencyKey,playerId,playerId,recipeId,playerId,playerId),
        env.DB.prepare(`UPDATE player_crafting_jobs SET status='consuming'
          WHERE idempotency_key=? AND player_id=? AND status='reserved'`)
          .bind(idempotencyKey,playerId),
        env.DB.prepare(`UPDATE player_inventory
          SET quantity=quantity-(
            SELECT CAST(json_extract(input.value,'$.quantity') AS INTEGER)
            FROM player_crafting_jobs job,crafting_recipe_catalog recipe,json_each(recipe.inputs_json) input
            WHERE job.idempotency_key=? AND job.player_id=? AND job.status='consuming'
              AND recipe.recipe_id=job.recipe_id
              AND json_extract(input.value,'$.itemId')=player_inventory.item_id
          ),updated_at=CURRENT_TIMESTAMP
          WHERE player_id=? AND item_id IN (
            SELECT json_extract(input.value,'$.itemId')
            FROM player_crafting_jobs job
            JOIN crafting_recipe_catalog recipe ON recipe.recipe_id=job.recipe_id,
              json_each(recipe.inputs_json) input
            WHERE job.idempotency_key=? AND job.player_id=? AND job.status='consuming'
          )`)
          .bind(idempotencyKey,playerId,playerId,idempotencyKey,playerId),
        env.DB.prepare(`UPDATE player_crafting_jobs SET status='running'
          WHERE idempotency_key=? AND player_id=? AND status='consuming'`)
          .bind(idempotencyKey,playerId),
      ]);
      const job = await env.DB.prepare(`SELECT job_id,player_id,recipe_id,output_item_id,output_quantity,
        status,started_at,ready_at,completed_at FROM player_crafting_jobs WHERE idempotency_key=?`)
        .bind(idempotencyKey).first<JobRow & { player_id: string }>();
      if (!job || job.player_id !== playerId || job.status !== 'running') {
        return json({ error: 'recipe_unavailable_level_or_materials_insufficient' }, 409);
      }
      return json({ job: jobPayload(job) }, 201);
    } catch { return json({ error: 'crafting_start_failed' }, 409); }
  }

  if (request.method === 'POST' && url.pathname === '/crafting/claim') {
    const body = await request.json().catch(() => null) as { jobId?: unknown } | null;
    if (!body || typeof body.jobId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.jobId)) {
      return json({ error: 'invalid_crafting_claim' }, 400);
    }
    try {
      const prior = await env.DB.prepare(`SELECT job_id,recipe_id,output_item_id,output_quantity,
        status,started_at,ready_at,completed_at FROM player_crafting_jobs
        WHERE job_id=? AND player_id=?`).bind(body.jobId,playerId).first<JobRow>();
      if (!prior) return json({ error: 'crafting_job_not_found' }, 404);
      if (prior.status === 'completed') return json({ job: jobPayload(prior), replayed: true });
      if (prior.status !== 'running' || prior.ready_at > Math.floor(Date.now()/1000)) {
        return json({ error: 'crafting_job_not_ready', readyAt: prior.ready_at }, 409);
      }
      const results = await env.DB.batch([
        env.DB.prepare(`UPDATE player_crafting_jobs SET status='claiming'
          WHERE job_id=? AND player_id=? AND status='running' AND ready_at<=unixepoch()
            AND EXISTS (
              SELECT 1 FROM item_catalog item
              LEFT JOIN player_inventory inv ON inv.player_id=player_crafting_jobs.player_id AND inv.item_id=item.item_id
              WHERE item.item_id=player_crafting_jobs.output_item_id
                AND COALESCE(inv.quantity,0)+player_crafting_jobs.output_quantity<=item.stack_limit
            )`).bind(body.jobId,playerId),
        env.DB.prepare(`INSERT INTO player_inventory(player_id,item_id,quantity,updated_at)
          SELECT player_id,output_item_id,output_quantity,CURRENT_TIMESTAMP
          FROM player_crafting_jobs WHERE job_id=? AND player_id=? AND status='claiming'
          ON CONFLICT(player_id,item_id) DO UPDATE SET
            quantity=player_inventory.quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP`)
          .bind(body.jobId,playerId),
        env.DB.prepare(`UPDATE player_professions
          SET experience=experience+(SELECT profession_xp FROM player_crafting_jobs WHERE job_id=?),
            level=MIN((SELECT max_level FROM profession_catalog WHERE profession_id=player_professions.profession_id),
              MAX(level,1+CAST((experience+(SELECT profession_xp FROM player_crafting_jobs WHERE job_id=?))/100 AS INTEGER))),
            updated_at=CURRENT_TIMESTAMP
          WHERE player_id=? AND profession_id=(SELECT profession_id FROM crafting_recipe_catalog
            WHERE recipe_id=(SELECT recipe_id FROM player_crafting_jobs WHERE job_id=?))
            AND EXISTS(SELECT 1 FROM player_crafting_jobs WHERE job_id=? AND player_id=? AND status='claiming')`)
          .bind(body.jobId,body.jobId,playerId,body.jobId,body.jobId,playerId),
        env.DB.prepare(`UPDATE player_crafting_jobs SET status='completed',completed_at=unixepoch()
          WHERE job_id=? AND player_id=? AND status='claiming'`).bind(body.jobId,playerId),
      ]);
      const changes = Number(results[0]?.meta?.changes ?? 0);
      if (changes !== 1) return json({ error: 'crafting_not_ready_or_inventory_full' }, 409);
      const completed = await env.DB.prepare(`SELECT job_id,recipe_id,output_item_id,output_quantity,
        status,started_at,ready_at,completed_at FROM player_crafting_jobs WHERE job_id=? AND player_id=?`)
        .bind(body.jobId,playerId).first<JobRow>();
      return json({ job: completed ? jobPayload(completed) : null }, 200);
    } catch { return json({ error: 'crafting_claim_failed' }, 409); }
  }

  return json({ error: 'method_not_allowed' }, 405);
}
