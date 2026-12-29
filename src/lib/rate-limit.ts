import { sql } from "drizzle-orm";
import { db } from "@/db";

/** Retorna true se a ação ainda está liberada para a chave informada. */
export async function rateLimit(key: string, max: number, windowSeconds: number) {
  const res = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limits (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN now() ELSE rate_limits.window_start END
    RETURNING count
  `);
  return Number(res.rows[0]?.count ?? 0) <= max;
}

export async function resetRateLimit(key: string) {
  await db.execute(sql`DELETE FROM rate_limits WHERE key = ${key}`);
}
