ALTER TABLE "price_rules" ADD COLUMN IF NOT EXISTS "start_days" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "price_rules" ADD COLUMN IF NOT EXISTS "start_time" text;--> statement-breakpoint
ALTER TABLE "price_rules" ADD COLUMN IF NOT EXISTS "end_time" text;--> statement-breakpoint
ALTER TABLE "price_rules" ADD COLUMN IF NOT EXISTS "duration_days" integer;--> statement-breakpoint
ALTER TABLE "price_rules" ADD COLUMN IF NOT EXISTS "flex_time" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "price_rules" ADD COLUMN IF NOT EXISTS "description" text;--> statement-breakpoint
ALTER TABLE "price_rules" ADD COLUMN IF NOT EXISTS "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "spaces" ADD COLUMN IF NOT EXISTS "offer_base_price" boolean DEFAULT true NOT NULL;
