import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { and, asc, eq } from "drizzle-orm";
import { ExternalLink, Power, Trash2 } from "lucide-react";
import { db } from "@/db";
import { spaces, spaceImages, priceRules } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { SpaceForm } from "@/components/spaces/space-form";
import { PhotosManager, PriceRules } from "@/components/spaces/space-manage";
import { ShareLinkCard } from "@/components/spaces/share-link";
import { appUrl } from "@/lib/mercadopago";
import { toggleSpaceStatusAction, deleteSpaceAction } from "../actions";

export const metadata = { title: "Editar espaço" };

export default async function EditSpace({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const ctx = await requireTenant("espacos");
  const { id } = await params;
  const { novo } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [space] = await db.select().from(spaces).where(and(eq(spaces.id, id), eq(spaces.tenantId, ctx.tenant.id))).limit(1);
  if (!space) notFound();
  const [photos, rules] = await Promise.all([
    db.select({ id: spaceImages.id }).from(spaceImages).where(eq(spaceImages.spaceId, id)).orderBy(asc(spaceImages.position)),
    db.select().from(priceRules).where(eq(priceRules.spaceId, id)).orderBy(asc(priceRules.sortOrder), asc(priceRules.createdAt)),
  ]);
  const shareUrl = `${appUrl()}/espacos/${space.slug}`;
  const qr = await QRCode.toDataURL(shareUrl, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: { dark: "#0b1f4d", light: "#ffffff" } });
  const toggle = toggleSpaceStatusAction.bind(null, id);
  const del = deleteSpaceAction.bind(null, id);

  return (
    <>
      <PageHeader
        title={space.name}
        description={<span className="inline-flex items-center gap-2">{space.category} · {space.city}-{space.state} <Badge tone={space.status === "active" ? "ok" : "neutral"} dot>{space.status === "active" ? "Ativo" : "Inativo"}</Badge></span>}
        crumbs={[{ label: "Início", href: "/painel" }, { label: "Meus espaços", href: "/painel/espacos" }, { label: space.name }]}
        actions={
          <>
            {space.status === "active" && (
              <Link href={`/espacos/${space.slug}`} target="_blank" className={buttonClass({ variant: "secondary" })}><ExternalLink className="size-4" /> Ver no site</Link>
            )}
            <ConfirmAction
              action={toggle}
              size="md"
              icon={<Power className="size-4" />}
              label={space.status === "active" ? "Desativar" : "Ativar"}
              title={space.status === "active" ? "Desativar este espaço?" : "Ativar este espaço?"}
              description={space.status === "active" ? "Ele sai do catálogo público e não recebe novos pedidos. As reservas existentes continuam valendo." : "Ele volta a aparecer no catálogo público."}
              confirmLabel={space.status === "active" ? "Desativar" : "Ativar"}
              confirmVariant={space.status === "active" ? "danger" : "primary"}
            />
            <ConfirmAction
              action={del}
              size="md"
              variant="danger-ghost"
              icon={<Trash2 className="size-4" />}
              label="Excluir"
              title="Excluir este espaço?"
              description="As fotos e os preços serão apagados e não dá para desfazer. Espaços com reservas no histórico não podem ser excluídos — desative-os."
              confirmLabel="Excluir definitivamente"
            />
          </>
        }
      />
      {novo && <p className="mb-6 rounded-xl bg-ok-bg px-4 py-3 text-sm text-ok">Espaço cadastrado. Agora envie as fotos e, se quiser, crie opções de preço.</p>}
      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <Card className="pb-5">
          <CardHeader title="Informações" description="Dados que aparecem na página pública do espaço." />
          <div className="px-5 pt-5">
            <SpaceForm values={space} />
          </div>
        </Card>
        <div className="space-y-6">
          <ShareLinkCard url={shareUrl} name={space.name} active={space.status === "active"} qr={qr} />
          <Card className="scroll-mt-24 pb-5" id="fotos">
            <CardHeader title="Fotos" description="A primeira foto é a capa no catálogo." />
            <div className="px-5 pt-5"><PhotosManager spaceId={id} photos={photos} /></div>
          </Card>
          <Card className="scroll-mt-24 pb-5" id="precos">
            <CardHeader title="Preços" description="Crie valores diferentes por período, horário ou tipo de evento." />
            <div className="px-5 pt-5"><PriceRules spaceId={id} base={{ priceCents: space.basePriceCents, kind: space.priceKind, checkInTime: space.checkInTime, checkOutTime: space.checkOutTime, offer: space.offerBasePrice }} rules={rules} /></div>
          </Card>
        </div>
      </div>
    </>
  );
}
