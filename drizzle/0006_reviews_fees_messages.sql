ALTER TABLE "spaces" ADD COLUMN IF NOT EXISTS "neighborhood" text;--> statement-breakpoint
ALTER TABLE "spaces" ADD COLUMN IF NOT EXISTS "show_map" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN IF NOT EXISTS "fees" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN IF NOT EXISTS "fees_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "reviews" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "space_id" uuid NOT NULL REFERENCES "spaces"("id") ON DELETE cascade,
  "reservation_id" uuid NOT NULL REFERENCES "reservations"("id") ON DELETE cascade,
  "user_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "author_name" text NOT NULL,
  "rating" integer NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
  "comment" text DEFAULT '' NOT NULL,
  "reply" text,
  "replied_at" timestamp with time zone,
  "hidden" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reviews_reservation_uq" ON "reviews" ("reservation_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reviews_space_idx" ON "reviews" ("space_id","created_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "space_fees" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "space_id" uuid NOT NULL REFERENCES "spaces"("id") ON DELETE cascade,
  "label" text NOT NULL,
  "amount_cents" integer NOT NULL CHECK ("amount_cents" > 0),
  "charge" text DEFAULT 'fixa' NOT NULL,
  "required" boolean DEFAULT true NOT NULL,
  "refundable" boolean DEFAULT false NOT NULL,
  "description" text,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "space_fees_space_idx" ON "space_fees" ("space_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auto_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "event" text NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "subject" text NOT NULL,
  "body" text NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "auto_messages_tenant_event_uq" ON "auto_messages" ("tenant_id","event");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auto_message_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reservation_id" uuid NOT NULL REFERENCES "reservations"("id") ON DELETE cascade,
  "event" text NOT NULL,
  "sent_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "auto_message_log_uq" ON "auto_message_log" ("reservation_id","event");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "favorites" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "space_id" uuid NOT NULL REFERENCES "spaces"("id") ON DELETE cascade,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "favorites_user_space_uq" ON "favorites" ("user_id","space_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "waitlist" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "space_id" uuid NOT NULL REFERENCES "spaces"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "day" date NOT NULL,
  "notified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "waitlist_uq" ON "waitlist" ("space_id","user_id","day");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waitlist_space_day_idx" ON "waitlist" ("space_id","day");
