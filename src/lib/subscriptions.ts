import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { notifyTenant } from "./notify";
import { brl, fmtDate } from "./utils";

/**
 * Rotina diária: cria a mensalidade dos assinantes que vencem em até 5 dias (ou cujo teste acabou)
 * e marca como "em atraso" quem passou do vencimento sem pagar.
 */
export async function runBillingCycle() {
  const applied = await applyPendingPlans();
  const created = await db.execute<{ tenant_id: string; amount_cents: number; due_date: string }>(sql`
    INSERT INTO subscription_payments (tenant_id, plan_id, amount_cents, due_date, status, gateway)
    SELECT t.id, p.id, p.price_cents,
      COALESCE(CASE WHEN t.subscription_status = 'trial' THEN t.trial_ends_at ELSE t.current_period_end END, now())::date,
      'pending', 'mercadopago'
    FROM tenants t JOIN plans p ON p.id = COALESCE(t.pending_plan_id, t.plan_id)
    WHERE t.status = 'active' AND p.price_cents > 0
      AND (
        (t.subscription_status = 'trial' AND t.trial_ends_at < now() + interval '3 days')
        OR (t.subscription_status IN ('active','past_due') AND (t.current_period_end IS NULL OR t.current_period_end < now() + interval '5 days'))
      )
      AND NOT EXISTS (SELECT 1 FROM subscription_payments sp WHERE sp.tenant_id = t.id AND sp.status = 'pending')
    RETURNING tenant_id, amount_cents, due_date::text
  `);
  for (const c of created.rows) {
    await notifyTenant(c.tenant_id, { type: "subscription", title: "Mensalidade disponível", body: `${brl(c.amount_cents)} com vencimento em ${fmtDate(c.due_date)}. Pague por Pix ou cartão.`, link: "/painel/assinatura" });
  }
  const overdue = await db.execute<{ id: string }>(sql`
    UPDATE tenants t SET subscription_status = 'past_due'
    WHERE t.status = 'active' AND t.subscription_status IN ('active','trial')
      AND EXISTS (SELECT 1 FROM subscription_payments sp WHERE sp.tenant_id = t.id AND sp.status = 'pending' AND sp.due_date < current_date)
    RETURNING t.id
  `);
  for (const t of overdue.rows) {
    await notifyTenant(t.id, { type: "subscription", title: "Mensalidade em atraso", body: "Regularize para continuar usando todos os recursos.", link: "/painel/assinatura" });
  }
  return { applied, created: created.rows.length, overdue: overdue.rows.length };
}

/** Efetiva as trocas para planos menores agendadas para o fim do período pago. */
export async function applyPendingPlans(tenantId?: string) {
  const rows = await db.execute<{ id: string; plan_id: string }>(sql`
    UPDATE tenants SET plan_id = pending_plan_id, pending_plan_id = NULL, pending_plan_at = NULL
    WHERE pending_plan_id IS NOT NULL AND pending_plan_at <= now() ${tenantId ? sql`AND id = ${tenantId}` : sql``}
    RETURNING id, plan_id
  `);
  for (const r of rows.rows) {
    const [p] = (await db.execute<{ name: string; max_spaces: number | null }>(sql`SELECT name, max_spaces FROM plans WHERE id = ${r.plan_id}`)).rows;
    let off = 0;
    if (p?.max_spaces) {
      const res = await db.execute(sql`
        UPDATE spaces SET status = 'inactive'
        WHERE id IN (
          SELECT id FROM spaces WHERE tenant_id = ${r.id} AND status = 'active'
          ORDER BY created_at DESC OFFSET ${p.max_spaces}
        )
      `);
      off = res.rowCount ?? 0;
    }
    await notifyTenant(r.id, {
      type: "subscription",
      title: `Seu plano agora é o ${p?.name ?? "novo plano"}`,
      body: off ? `${off} ${off === 1 ? "espaço saiu" : "espaços saíram"} do ar por causa do limite do plano. Você pode escolher quais ficam ativos em Meus espaços.` : "A troca de plano agendada foi concluída.",
      link: off ? "/painel/espacos" : "/painel/assinatura",
    });
  }
  return rows.rows.length;
}
