import "dotenv/config";
import { Pool } from "pg";
import { z } from "zod";
import { createOidcVerifier } from "./auth.js";
import { buildApp } from "./app.js";

const envSchema = z.object({
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z.string().url(),
  DATABASE_SSL: z.enum(["true", "false"]).default("false"),
  AUTH_ISSUER: z.string().url(),
  AUTH_AUDIENCE: z.string().min(1),
  AUTH_JWKS_URL: z.string().url(),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
});

const env = envSchema.parse(process.env);
const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ...(env.DATABASE_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : {}),
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

const app = buildApp({
  pool,
  corsOrigins: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean),
  tokenVerifier: createOidcVerifier({
    issuer: env.AUTH_ISSUER,
    audience: env.AUTH_AUDIENCE,
    jwksUrl: env.AUTH_JWKS_URL,
  }, async (issuer, subject) => {
    const result = await pool.query<{ user_id: string }>(
      `select i.user_id from public.fa_identities i
       join public.fa_users u on u.id = i.user_id
      where i.issuer = $1 and i.subject = $2 and u.status = 'ACTIVE'
      limit 1`,
      [issuer, subject],
    );
    return result.rows[0]?.user_id ?? null;
  }),
});

const shutdown = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

try {
  await app.listen({ host: env.HOST, port: env.PORT });
} catch (error) {
  app.log.error(error);
  await pool.end();
  process.exit(1);
}
