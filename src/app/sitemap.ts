import type { MetadataRoute } from "next";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { spaces, tenants } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const list = await db.select({ slug: spaces.slug, createdAt: spaces.createdAt }).from(spaces).innerJoin(tenants, eq(tenants.id, spaces.tenantId)).where(and(eq(spaces.status, "active"), eq(tenants.status, "active"))).catch(() => []);
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/espacos`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/como-funciona` },
    { url: `${base}/para-proprietarios` },
    ...list.map((s) => ({ url: `${base}/espacos/${s.slug}`, lastModified: s.createdAt })),
  ];
}
