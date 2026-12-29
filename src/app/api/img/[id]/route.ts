import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { spaceImages } from "@/db/schema";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [img] = await db.select({ data: spaceImages.data, mime: spaceImages.mime }).from(spaceImages).where(eq(spaceImages.id, id)).limit(1);
  if (!img) return new Response("Not found", { status: 404 });
  const headers = { "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" };
  if (new URL(req.url).searchParams.get("og") === "1") {
    const jpg = await sharp(img.data).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(jpg), { headers: { ...headers, "Content-Type": "image/jpeg" } });
  }
  return new Response(new Uint8Array(img.data), { headers: { ...headers, "Content-Type": img.mime } });
}
