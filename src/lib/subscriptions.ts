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
  const created = await db.execute<{ tenant_id: string; amount_cents: number; due_date: string }>(sql`
    INSERT INTO subscription_payments (tenant_id, plan_id, amount_cents, due_date, status, gateway)
    SELECT t.id, p.id, p.price_cents,
      COALESCE(CASE WHEN t.subscription_status = 'trial' THEN t.trial_ends_at ELSE t.current_period_end END, now())::date,
      'pending', 'mercadopago'
    FROM tenants t JOIN plans p ON p.id = t.plan_id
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
  return { created: created.rows.length, overdue: overdue.rows.length };
}
