import "server-only";
import { and, asc, desc, eq, gte, ilike, lte, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { favorites, spaces, tenants } from "@/db/schema";
import { spacesBusyOnDaySql } from "./availability";

export const coverSql = sql<string | null>`(SELECT id FROM space_images WHERE space_id = "spaces"."id" ORDER BY position LIMIT 1)`;

export const featuredSql = sql<boolean>`COALESCE((SELECT (p.features->>'featured')::boolean FROM plans p JOIN tenants t2 ON t2.plan_id = p.id WHERE t2.id = "spaces"."tenant_id"), false)`;

/** Preço mostrado no catálogo: o valor base, ou o menor pacote quando o dono escondeu o valor base. */
export const displayPriceSql = sql<number>`(CASE WHEN "spaces"."offer_base_price" THEN "spaces"."base_price_cents" ELSE COALESCE((SELECT MIN(pr.price_cents) FROM price_rules pr WHERE pr.space_id = "spaces"."id"), "spaces"."base_price_cents") END)::int`;
export const displayKindSql = sql<string>`(CASE WHEN "spaces"."offer_base_price" THEN "spaces"."price_kind"::text ELSE COALESCE((SELECT pr.kind::text FROM price_rules pr WHERE pr.space_id = "spaces"."id" ORDER BY pr.price_cents LIMIT 1), "spaces"."price_kind"::text) END)`;
export const fromPriceSql = sql<boolean>`(NOT "spaces"."offer_base_price" AND EXISTS (SELECT 1 FROM price_rules pr WHERE pr.space_id = "spaces"."id"))`;

export const ratingAvgSql = sql<number | null>`(SELECT AVG(rv.rating)::float FROM reviews rv WHERE rv.space_id = "spaces"."id" AND rv.hidden = false)`;
export const ratingCountSql = sql<number>`(SELECT COUNT(*)::int FROM reviews rv WHERE rv.space_id = "spaces"."id" AND rv.hidden = false)`;

export const publicSpaceFields = {
  id: spaces.id, ratingAvg: ratingAvgSql, ratingCount: ratingCountSql,
  slug: spaces.slug, name: spaces.name, category: spaces.category, city: spaces.city, state: spaces.state,
  capacity: spaces.capacity, basePriceCents: displayPriceSql, priceKind: displayKindSql, fromPrice: fromPriceSql, cover: coverSql, featured: featuredSql,
};

export function visibleSpaceConds(): SQL[] {
  return [eq(spaces.status, "active"), eq(tenants.status, "active")];
}

export type CatalogFilters = { cidade?: string; categoria?: string; min?: string; max?: string; pessoas?: string; data?: string; ordem?: string; pagina?: string };

export async function searchSpaces(f: CatalogFilters, pageSize = 24) {
  const conds = visibleSpaceConds();
  if (f.cidade) conds.push(ilike(spaces.city, `%${f.cidade.split("-")[0]!.trim()}%`));
  if (f.categoria) conds.push(eq(spaces.category, f.categoria));
  const min = Number(f.min), max = Number(f.max), ppl = Number(f.pessoas);
  if (min > 0) conds.push(sql`${displayPriceSql} >= ${Math.round(min * 100)}`);
  if (max > 0) conds.push(sql`${displayPriceSql} <= ${Math.round(max * 100)}`);
  if (ppl > 0) conds.push(gte(spaces.capacity, Math.floor(ppl)));
  if (f.data && /^\d{4}-\d{2}-\d{2}$/.test(f.data)) conds.push(sql`NOT ${spacesBusyOnDaySql(f.data)}`);
  const page = Math.max(1, Number(f.pagina) || 1);
  const order = f.ordem === "menor" ? [asc(displayPriceSql)] : f.ordem === "maior" ? [desc(displayPriceSql)] : f.ordem === "recentes" ? [desc(spaces.createdAt)] : [desc(featuredSql), desc(spaces.createdAt)];
  const where = and(...conds);
  const [rows, [{ total }]] = await Promise.all([
    db.select(publicSpaceFields).from(spaces).innerJoin(tenants, eq(tenants.id, spaces.tenantId)).where(where).orderBy(...order).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: sql<number>`count(*)::int` }).from(spaces).innerJoin(tenants, eq(tenants.id, spaces.tenantId)).where(where),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function publicCities() {
  const r = await db
    .selectDistinct({ city: spaces.city, state: spaces.state })
    .from(spaces)
    .innerJoin(tenants, eq(tenants.id, spaces.tenantId))
    .where(and(...visibleSpaceConds()))
    .orderBy(asc(spaces.city))
    .limit(200);
  return r;
}

export async function favoriteIdsFor(user: { id: string; role: string } | null) {
  if (!user || user.role !== "customer") return null;
  const rows = await db.select({ spaceId: favorites.spaceId }).from(favorites).where(eq(favorites.userId, user.id));
  return new Set(rows.map((r) => r.spaceId));
}
