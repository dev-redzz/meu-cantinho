ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "pending_plan_id" uuid REFERENCES "plans"("id");--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "pending_plan_at" timestamp with time zone;
