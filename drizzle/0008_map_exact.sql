ALTER TABLE "spaces" ADD COLUMN IF NOT EXISTS "map_exact" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "spaces" ADD COLUMN IF NOT EXISTS "latitude" double precision;--> statement-breakpoint
ALTER TABLE "spaces" ADD COLUMN IF NOT EXISTS "longitude" double precision;
--> statement-breakpoint
UPDATE "spaces" SET "map_exact" = false WHERE "created_at" < now() - interval '1 minute' AND "latitude" IS NULL;
