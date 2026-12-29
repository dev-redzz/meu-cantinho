CREATE TABLE "mp_charges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"method" text DEFAULT 'pix' NOT NULL,
	"reservation_id" uuid,
	"subscription_payment_id" uuid,
	"payment_kind" text,
	"mp_payment_id" text,
	"mp_preference_id" text,
	"amount_cents" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"qr_code" text,
	"qr_base64" text,
	"checkout_url" text,
	"expires_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "mp_access_token" text;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "mp_account_label" text;--> statement-breakpoint
ALTER TABLE "mp_charges" ADD CONSTRAINT "mp_charges_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mp_charges" ADD CONSTRAINT "mp_charges_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mp_charges" ADD CONSTRAINT "mp_charges_subscription_payment_id_subscription_payments_id_fk" FOREIGN KEY ("subscription_payment_id") REFERENCES "public"."subscription_payments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mp_charges_tenant_idx" ON "mp_charges" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "mp_charges_res_idx" ON "mp_charges" USING btree ("reservation_id");--> statement-breakpoint
CREATE INDEX "mp_charges_sub_idx" ON "mp_charges" USING btree ("subscription_payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mp_charges_payment_uq" ON "mp_charges" USING btree ("mp_payment_id");