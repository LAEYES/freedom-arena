import type { AuthIdentity } from './auth';

interface ArtifactEnv { DB: D1Database; }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8' },
});
const validKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9:_-]{16,96}$/.test(value);
const validItem = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9-]{2,64}$/.test(value);

export async function handleArtifactRequest(
  request: Request, env: ArtifactEnv, identity: AuthIdentity,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/artifacts')) return null;
  const playerId = identity.subject;

  if (request.method === 'GET' && url.pathname === '/artifacts') {
    try {
      const [owned,equipped] = await Promise.all([
        env.DB.prepare(`SELECT a.item_id AS itemId,i.display_name AS displayName,a.equipment_slot AS slot,
          a.effect_json AS effectJson,a.acquisition_method AS acquisitionMethod,
          inv.quantity AS quantity
          FROM artifact_catalog a JOIN item_catalog i ON i.item_id=a.item_id
          JOIN player_inventory inv ON inv.item_id=a.item_id AND inv.player_id=? AND inv.quantity>0
          ORDER BY a.equipment_slot,a.item_id`).bind(playerId).all<Record<string,unknown>>(),
        env.DB.prepare(`SELECT e.equipment_slot AS slot,e.item_id AS itemId,i.display_name AS displayName,
          a.effect_json AS effectJson,e.equipped_at AS equippedAt
          FROM player_equipped_artifacts e JOIN artifact_catalog a ON a.item_id=e.item_id
          JOIN item_catalog i ON i.item_id=e.item_id
          WHERE e.player_id=? ORDER BY e.equipment_slot`).bind(playerId).all<Record<string,unknown>>(),
      ]);
      const parse = (row: Record<string,unknown>) => ({...row,effect:JSON.parse(String(row.effectJson)),effectJson:undefined});
      return json({ owned: owned.results.map(parse), equipped: equipped.results.map(parse) });
    } catch { return json({ error: 'artifact_inventory_unavailable' },500); }
  }

  if (request.method === 'POST' && url.pathname === '/artifacts/equip') {
    const body = await request.json().catch(() => null) as { itemId?:unknown; idempotencyKey?:unknown } | null;
    if (!body || !validItem(body.itemId) || !validKey(body.idempotencyKey)) {
      return json({ error:'invalid_artifact_equip_request' },400);
    }
    const {itemId,idempotencyKey}=body;
    try {
      const prior=await env.DB.prepare(`SELECT player_id,item_id,equipment_slot,status
        FROM artifact_equip_operations WHERE idempotency_key=?`)
        .bind(idempotencyKey).first<{player_id:string;item_id:string;equipment_slot:string;status:string}>();
      if(prior) {
        if(prior.player_id!==playerId) return json({error:'idempotency_key_conflict'},409);
        return json({operation:prior,replayed:true});
      }
      const artifact=await env.DB.prepare(`SELECT equipment_slot AS slot,unique_equipped AS uniqueEquipped
        FROM artifact_catalog WHERE item_id=?`).bind(itemId)
        .first<{slot:string;uniqueEquipped:number}>();
      if(!artifact) return json({error:'artifact_not_found'},404);
      const current=await env.DB.prepare(`SELECT item_id FROM player_equipped_artifacts
        WHERE player_id=? AND equipment_slot=?`).bind(playerId,artifact.slot)
        .first<{item_id:string}>();
      if(current?.item_id===itemId) return json({error:'artifact_already_equipped'},409);

      const results=await env.DB.batch([
        env.DB.prepare(`INSERT OR IGNORE INTO artifact_equip_operations
          (idempotency_key,player_id,item_id,equipment_slot,status)
          SELECT ?,?,?,a.equipment_slot,'reserved'
          FROM artifact_catalog a
          JOIN player_inventory inv ON inv.player_id=? AND inv.item_id=a.item_id AND inv.quantity>=1
          WHERE a.item_id=?
            AND (a.unique_equipped=0 OR NOT EXISTS(
              SELECT 1 FROM player_equipped_artifacts e WHERE e.player_id=? AND e.item_id=a.item_id
            ))
            AND NOT EXISTS(
              SELECT 1 FROM player_equipped_artifacts old
              JOIN item_catalog old_item ON old_item.item_id=old.item_id
              LEFT JOIN player_inventory old_inv ON old_inv.player_id=old.player_id AND old_inv.item_id=old.item_id
              WHERE old.player_id=? AND old.equipment_slot=a.equipment_slot
                AND COALESCE(old_inv.quantity,0)>=old_item.stack_limit
            )`)
          .bind(idempotencyKey,playerId,itemId,playerId,itemId,playerId,playerId),
        env.DB.prepare(`UPDATE artifact_equip_operations SET status='processing'
          WHERE idempotency_key=? AND player_id=? AND status='reserved'`)
          .bind(idempotencyKey,playerId),
        env.DB.prepare(`INSERT INTO player_inventory(player_id,item_id,quantity,updated_at)
          SELECT old.player_id,old.item_id,1,CURRENT_TIMESTAMP
          FROM player_equipped_artifacts old
          JOIN artifact_equip_operations op ON op.player_id=old.player_id
            AND op.equipment_slot=old.equipment_slot AND op.status='processing'
          WHERE op.idempotency_key=? AND old.player_id=?
          ON CONFLICT(player_id,item_id) DO UPDATE SET
            quantity=player_inventory.quantity+1,updated_at=CURRENT_TIMESTAMP`)
          .bind(idempotencyKey,playerId),
        env.DB.prepare(`DELETE FROM player_equipped_artifacts
          WHERE player_id=? AND equipment_slot=(
            SELECT equipment_slot FROM artifact_equip_operations
            WHERE idempotency_key=? AND player_id=? AND status='processing'
          )`).bind(playerId,idempotencyKey,playerId),
        env.DB.prepare(`UPDATE player_inventory SET quantity=quantity-1,updated_at=CURRENT_TIMESTAMP
          WHERE player_id=? AND item_id=?
            AND quantity>=1
            AND EXISTS(SELECT 1 FROM artifact_equip_operations
              WHERE idempotency_key=? AND player_id=? AND status='processing')`)
          .bind(playerId,itemId,idempotencyKey,playerId),
        env.DB.prepare(`INSERT INTO player_equipped_artifacts(player_id,equipment_slot,item_id)
          SELECT player_id,equipment_slot,item_id FROM artifact_equip_operations
          WHERE idempotency_key=? AND player_id=? AND status='processing'`)
          .bind(idempotencyKey,playerId),
        env.DB.prepare(`UPDATE artifact_equip_operations SET status='completed'
          WHERE idempotency_key=? AND player_id=? AND status='processing'`)
          .bind(idempotencyKey,playerId),
      ]);
      const operation=await env.DB.prepare(`SELECT player_id,item_id,equipment_slot,status
        FROM artifact_equip_operations WHERE idempotency_key=?`).bind(idempotencyKey)
        .first<{player_id:string;item_id:string;equipment_slot:string;status:string}>();
      if(!operation || operation.player_id!==playerId || operation.status!=='completed') {
        return json({error:'artifact_not_owned_or_slot_conflict'},409);
      }
      return json({operation},201);
    } catch { return json({error:'artifact_equip_failed'},409); }
  }
  return json({error:'method_not_allowed'},405);
}
