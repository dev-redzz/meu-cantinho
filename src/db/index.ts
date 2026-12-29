import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };

function sslFor(url: string) {
  if (/localhost|127\.0\.0\.1|\.railway\.internal/.test(url) || process.env.DATABASE_SSL === "false") return undefined;
  return { rejectUnauthorized: false };
}

const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/meucantinho";

export const pool =
  globalForDb.pool ??
  new Pool({ connectionString: url, ssl: sslFor(url), max: Number(process.env.DB_POOL_MAX ?? 10) });

if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
export { schema };
