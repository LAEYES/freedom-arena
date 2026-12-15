import type { AuthIdentity } from './auth';

export interface EconomyEnv {
  DB: D1Database;
}

const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

const isId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9:_-]{8,128}$/.test(value);

const isPositiveInt = (value: unknown, max: number): value is number =>
  Number.isSafeInteger(value) && Number(value) > 0 && Number(value) <= max;

type ListingRow = {
  listing_id: string; seller_id: string; item_id: string;
  quantity_initial: number; quantity_remaining: number;
  unit_price: number; status: string; created_at: string;
};

/**
 * Authenticated read/listing boundary. The caller must pass the identity
 * produced by verifySupabaseBearer; player IDs are never accepted as authority.
 */
export async function handleEconomyRequest(
  request: Request,
  env: EconomyEnv,
  identity: AuthIdentity,
): Promise<Response | null> {
  const url = new URL(request.url);
  const playerId = identity.subject;

  if (url.pathname === '/economy/inventory' && request.method === 'GET') {
    try {
      const [wallet, inventory] = await Promise.all([
        env.DB.prepare('SELECT credits FROM player_wallets WHERE player_id=?')
          .bind(playerId).first<{ credits: number }>(),
        env.DB.prepare(`SELECT i.item_id AS itemId, c.display_name AS name,
          c.rarity, c.category, i.quantity
          FROM player_inventory i JOIN item_catalog c ON c.item_id=i.item_id
          WHERE i.player_id=? AND i.quantity>0 ORDER BY c.category,c.display_name`)
          .bind(playerId).all(),
      ]);
      if (!wallet) return response({ error: 'player_wallet_not_initialized' }, 409);
      return response({ wallet: { credits: wallet.credits }, items: inventory.results });
    } catch {
      return response({ error: 'inventory_read_failed' }, 500);
    }
  }

  if (url.pathname === '/market/listings' && request.method === 'GET') {
    const itemId = url.searchParams.get('itemId');
    const rawLimit = Number(url.searchParams.get('limit') ?? 30);
    const limit = Number.isInteger(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 30;
    try {
      const rows = await env.DB.prepare(`SELECT listing_id AS listingId,
        seller_id AS sellerId,item_id AS itemId,quantity_remaining AS quantity,
        unit_price AS unitPrice,created_at AS createdAt
        FROM player_market_listings
        WHERE status='open' AND quantity_remaining>0
          AND (? IS NULL OR item_id=?)
        ORDER BY unit_price ASC,created_at ASC LIMIT ?`)
        .bind(itemId, itemId, limit).all();
      return response({ listings: rows.results });
    } catch {
      return response({ error: 'market_read_failed' }, 500);
    }
  }

  if (url.pathname === '/market/listings' && request.method === 'POST') {
    const body = await request.json().catch(() => null) as {
      itemId?: unknown; quantity?: unknown; unitPrice?: unknown; listingId?: unknown;
    } | null;
    if (!body || typeof body.itemId !== 'string' || !/^[a-z0-9-]{2,64}$/.test(body.itemId)
      || !isPositiveInt(body.quantity, 999) || !isPositiveInt(body.unitPrice, 1_000_000)
      || !isId(body.listingId)) {
      return response({ error: 'invalid_listing_payload' }, 400);
    }

    try {
      const item = await env.DB.prepare(`SELECT stack_limit AS stackLimit,tradeable
        FROM item_catalog WHERE item_id=? AND enabled=1`)
        .bind(body.itemId).first<{ stackLimit: number; tradeable: number }>();
      if (!item || item.tradeable !== 1) return response({ error: 'item_not_tradeable' }, 422);
      if (body.quantity > item.stackLimit) return response({ error: 'quantity_exceeds_stack_limit' }, 422);

      const results = await env.DB.batch([
        env.DB.prepare(`UPDATE player_inventory SET quantity=quantity-?,updated_at=CURRENT_TIMESTAMP
          WHERE player_id=? AND item_id=? AND quantity>=?`)
          .bind(body.quantity, playerId, body.itemId, body.quantity),
        env.DB.prepare(`INSERT INTO player_market_listings
          (listing_id,seller_id,item_id,quantity_initial,quantity_remaining,unit_price,status)
          SELECT ?,?,?,?, ?,?,'open' WHERE changes()=1`)
          .bind(body.listingId, playerId, body.itemId, body.quantity, body.quantity),
      ]);
      if (Number(results[0]?.meta?.changes ?? 0) !== 1
        || Number(results[1]?.meta?.changes ?? 0) !== 1) {
        return response({ error: 'insufficient_inventory_or_listing_conflict' }, 409);
      }
      return response({
        listing: {
          listingId: body.listingId, sellerId: playerId, itemId: body.itemId,
          quantity: body.quantity, unitPrice: body.unitPrice, status: 'open',
        },
      }, 201);
    } catch {
      return response({ error: 'listing_create_failed' }, 500);
    }
  }

  return null;
}
