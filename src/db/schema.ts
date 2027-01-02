import {
  doublePrecision,
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  date,
  index,
  uniqueIndex,
  customType,
  pgEnum,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const roleEnum = pgEnum("user_role", ["superadmin", "owner", "staff", "customer"]);
export const tenantStatusEnum = pgEnum("tenant_status", ["active", "suspended"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", ["trial", "active", "past_due", "canceled"]);
export const spaceStatusEnum = pgEnum("space_status", ["active", "inactive"]);
export const priceKindEnum = pgEnum("price_kind", ["diaria", "periodo", "hora", "evento"]);
export const reservationStatusEnum = pgEnum("reservation_status", [
  "requested",
  "awaiting_payment",
  "confirmed",
  "completed",
  "canceled",
]);
export const paymentStatusEnum = pgEnum("payment_status", ["confirmed", "pending_review", "rejected"]);
export const paymentMethodEnum = pgEnum("payment_method", ["pix", "dinheiro", "cartao", "transferencia", "outro"]);
export const paymentKindEnum = pgEnum("payment_kind", ["sinal", "restante", "integral", "outro"]);
export const subPaymentStatusEnum = pgEnum("sub_payment_status", ["pending", "paid", "failed", "canceled"]);

export type PlanFeatures = {
  reports: boolean;
  contracts: boolean;
  publicPage: boolean;
  staff: boolean;
  advancedReports: boolean;
  whatsapp: boolean;
  featured?: boolean;
};

export const plans = pgTable("plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  priceCents: integer("price_cents").notNull().default(0),
  maxSpaces: integer("max_spaces"),
  maxStaff: integer("max_staff").notNull().default(0),
  features: jsonb("features").$type<PlanFeatures>().notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    document: text("document"),
    email: text("email").notNull(),
    phone: text("phone"),
    whatsapp: text("whatsapp"),
    address: text("address"),
    city: text("city"),
    state: text("state"),
    about: text("about"),
    pixKey: text("pix_key"),
    cancelPolicy: text("cancel_policy"),
    contractTerms: text("contract_terms"),
    status: tenantStatusEnum("status").notNull().default("active"),
    planId: uuid("plan_id").references(() => plans.id),
    subscriptionStatus: subscriptionStatusEnum("subscription_status").notNull().default("trial"),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    pendingPlanId: uuid("pending_plan_id").references(() => plans.id),
    pendingPlanAt: timestamp("pending_plan_at", { withTimezone: true }),
    whatsappEnabled: boolean("whatsapp_enabled").notNull().default(false),
    whatsappToken: text("whatsapp_token"),
    whatsappPhoneId: text("whatsapp_phone_id"),
    mpAccessToken: text("mp_access_token"),
    mpAccountLabel: text("mp_account_label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tenants_plan_idx").on(t.planId)],
);

export type StaffPermissions = {
  reservas: boolean;
  espacos: boolean;
  financeiro: boolean;
  clientes: boolean;
  configuracoes: boolean;
};

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    phone: text("phone"),
    document: text("document"),
    role: roleEnum("role").notNull(),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    permissions: jsonb("permissions").$type<StaffPermissions>(),
    active: boolean("active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), index("users_tenant_idx").on(t.tenantId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_tenant_idx").on(t.tenantId)],
);

export const spaces = pgTable(
  "spaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull().default(""),
    address: text("address"),
    neighborhood: text("neighborhood"),
    showMap: boolean("show_map").notNull().default(true),
    mapExact: boolean("map_exact").notNull().default(true),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    capacity: integer("capacity").notNull().default(0),
    bedrooms: integer("bedrooms").notNull().default(0),
    bathrooms: integer("bathrooms").notNull().default(0),
    pool: boolean("pool").notNull().default(false),
    grill: boolean("grill").notNull().default(false),
    parking: boolean("parking").notNull().default(false),
    leisureArea: boolean("leisure_area").notNull().default(false),
    customAmenities: jsonb("custom_amenities").$type<string[]>().notNull().default([]),
    basePriceCents: integer("base_price_cents").notNull(),
    priceKind: priceKindEnum("price_kind").notNull().default("diaria"),
    offerBasePrice: boolean("offer_base_price").notNull().default(true),
    rules: text("rules"),
    checkInTime: text("check_in_time").notNull().default("08:00"),
    checkOutTime: text("check_out_time").notNull().default("18:00"),
    depositPercent: integer("deposit_percent").notNull().default(30),
    status: spaceStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("spaces_slug_uq").on(t.slug),
    index("spaces_tenant_idx").on(t.tenantId),
    index("spaces_city_idx").on(t.city),
    index("spaces_category_idx").on(t.category),
  ],
);

export const spaceImages = pgTable(
  "space_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    mime: text("mime").notNull(),
    width: integer("width"),
    height: integer("height"),
    position: integer("position").notNull().default(0),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("space_images_space_idx").on(t.spaceId)],
);

export const priceRules = pgTable(
  "price_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    kind: priceKindEnum("kind").notNull(),
    priceCents: integer("price_cents").notNull(),
    startDays: jsonb("start_days").$type<number[]>().notNull().default([]),
    startTime: text("start_time"),
    endTime: text("end_time"),
    durationDays: integer("duration_days"),
    flexTime: boolean("flex_time").notNull().default(false),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("price_rules_space_idx").on(t.spaceId)],
);

export const blockedDates = pgTable(
  "blocked_dates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("blocked_space_idx").on(t.spaceId, t.startDate)],
);

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    document: text("document"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("customers_tenant_idx").on(t.tenantId), index("customers_user_idx").on(t.userId)],
);

export const reservations = pgTable(
  "reservations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "restrict" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    guests: integer("guests").notNull().default(1),
    eventType: text("event_type"),
    priceLabel: text("price_label").notNull(),
    priceKind: priceKindEnum("price_kind").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    quantity: integer("quantity").notNull().default(1),
    totalCents: integer("total_cents").notNull(),
    fees: jsonb("fees").$type<ReservationFee[]>().notNull().default([]),
    feesCents: integer("fees_cents").notNull().default(0),
    depositCents: integer("deposit_cents").notNull().default(0),
    paymentMethod: text("payment_method"),
    status: reservationStatusEnum("status").notNull().default("requested"),
    cancelRequested: boolean("cancel_requested").notNull().default(false),
    cancelReason: text("cancel_reason"),
    notes: text("notes"),
    source: text("source").notNull().default("site"),
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("reservations_code_uq").on(t.code),
    index("reservations_tenant_idx").on(t.tenantId, t.startAt),
    index("reservations_space_idx").on(t.spaceId, t.startAt),
    index("reservations_customer_idx").on(t.customerId),
    index("reservations_status_idx").on(t.tenantId, t.status),
  ],
);

export const reservationEvents = pgTable(
  "reservation_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reservationId: uuid("reservation_id")
      .notNull()
      .references(() => reservations.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reservation_events_res_idx").on(t.reservationId)],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    reservationId: uuid("reservation_id")
      .notNull()
      .references(() => reservations.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    method: paymentMethodEnum("method").notNull(),
    kind: paymentKindEnum("kind").notNull(),
    status: paymentStatusEnum("status").notNull().default("confirmed"),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
    receiptFileId: uuid("receipt_file_id").references(() => files.id, { onDelete: "set null" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payments_tenant_idx").on(t.tenantId, t.paidAt), index("payments_res_idx").on(t.reservationId)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id").references(() => spaces.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    category: text("category").notNull(),
    amountCents: integer("amount_cents").notNull(),
    date: date("date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("expenses_tenant_idx").on(t.tenantId, t.date)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_tenant_idx").on(t.tenantId, t.createdAt), index("notifications_user_idx").on(t.userId)],
);

export const whatsappMessages = pgTable(
  "whatsapp_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
    to: text("to").notNull(),
    body: text("body").notNull(),
    status: text("status").notNull(),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("wa_tenant_idx").on(t.tenantId)],
);

export const subscriptionPayments = pgTable(
  "subscription_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").references(() => plans.id),
    amountCents: integer("amount_cents").notNull(),
    status: subPaymentStatusEnum("status").notNull().default("pending"),
    dueDate: date("due_date").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    method: text("method"),
    gateway: text("gateway"),
    gatewayRef: text("gateway_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sub_payments_tenant_idx").on(t.tenantId)],
);

export const tenantsRelations = relations(tenants, ({ one, many }) => ({
  plan: one(plans, { fields: [tenants.planId], references: [plans.id] }),
  spaces: many(spaces),
}));
export const spacesRelations = relations(spaces, ({ one, many }) => ({
  tenant: one(tenants, { fields: [spaces.tenantId], references: [tenants.id] }),
  images: many(spaceImages),
  priceRules: many(priceRules),
}));
export const spaceImagesRelations = relations(spaceImages, ({ one }) => ({
  space: one(spaces, { fields: [spaceImages.spaceId], references: [spaces.id] }),
}));
export const priceRulesRelations = relations(priceRules, ({ one }) => ({
  space: one(spaces, { fields: [priceRules.spaceId], references: [spaces.id] }),
}));

export type Tenant = typeof tenants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Space = typeof spaces.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Reservation = typeof reservations.$inferSelect;
export type ReservationStatus = Reservation["status"];
export type PriceKind = Space["priceKind"];

export const passwordResets = pgTable(
  "password_resets",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_resets_user_idx").on(t.userId)],
);

export const mpCharges = pgTable(
  "mp_charges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"reservation" | "subscription">().notNull(),
    method: text("method").$type<"pix" | "checkout">().notNull().default("pix"),
    reservationId: uuid("reservation_id").references(() => reservations.id, { onDelete: "cascade" }),
    subscriptionPaymentId: uuid("subscription_payment_id").references(() => subscriptionPayments.id, { onDelete: "cascade" }),
    paymentKind: text("payment_kind"),
    mpPaymentId: text("mp_payment_id"),
    mpPreferenceId: text("mp_preference_id"),
    amountCents: integer("amount_cents").notNull(),
    status: text("status").notNull().default("pending"),
    qrCode: text("qr_code"),
    qrBase64: text("qr_base64"),
    checkoutUrl: text("checkout_url"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("mp_charges_tenant_idx").on(t.tenantId),
    index("mp_charges_res_idx").on(t.reservationId),
    index("mp_charges_sub_idx").on(t.subscriptionPaymentId),
    uniqueIndex("mp_charges_payment_uq").on(t.mpPaymentId),
  ],
);

export type ReservationFee = { label: string; amountCents: number; refundable: boolean };

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id").notNull().references(() => spaces.id, { onDelete: "cascade" }),
    reservationId: uuid("reservation_id").notNull().references(() => reservations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull().default(""),
    reply: text("reply"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    hidden: boolean("hidden").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("reviews_reservation_uq").on(t.reservationId), index("reviews_space_idx").on(t.spaceId, t.createdAt)],
);

export const spaceFees = pgTable(
  "space_fees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id").notNull().references(() => spaces.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    amountCents: integer("amount_cents").notNull(),
    charge: text("charge").notNull().default("fixa"),
    required: boolean("required").notNull().default(true),
    refundable: boolean("refundable").notNull().default(false),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("space_fees_space_idx").on(t.spaceId)],
);

export const autoMessages = pgTable(
  "auto_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("auto_messages_tenant_event_uq").on(t.tenantId, t.event)],
);

export const autoMessageLog = pgTable(
  "auto_message_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reservationId: uuid("reservation_id").notNull().references(() => reservations.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("auto_message_log_uq").on(t.reservationId, t.event)],
);

export const favorites = pgTable(
  "favorites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id").notNull().references(() => spaces.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("favorites_user_space_uq").on(t.userId, t.spaceId)],
);

export const waitlist = pgTable(
  "waitlist",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id").notNull().references(() => spaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("waitlist_uq").on(t.spaceId, t.userId, t.day), index("waitlist_space_day_idx").on(t.spaceId, t.day)],
);
