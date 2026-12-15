import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const wasteMaterials = pgTable(
  "waste_materials",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    price: integer("price").notNull(),
    points: integer("points").notNull(),
    preparation: text("preparation").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("waste_materials_price_check", sql`${t.price} >= 0`),
    check("waste_materials_points_check", sql`${t.points} >= 0`),
  ],
);

export const missionDefinitions = pgTable(
  "mission_definitions",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    reward: integer("reward").notNull(),
    target: doublePrecision("target").notNull(),
    kind: text("kind").notNull(),
  },
  (t) => [
    check("mission_definitions_reward_check", sql`${t.reward} >= 0`),
    check("mission_definitions_target_check", sql`${t.target} > 0`),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    address: text("address").notNull().default(""),
    role: text("role").notNull().default("customer"),
    quizPassed: integer("quiz_passed").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    check("users_role_check", sql`${t.role} IN ('customer', 'operator', 'courier')`),
    check("users_quiz_passed_check", sql`${t.quizPassed} IN (0, 1)`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_unique").on(t.tokenHash),
    index("sessions_user_id_idx").on(t.userId),
  ],
);

export const couriers = pgTable(
  "couriers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    zone: text("zone").notNull().default("Kota Padang"),
    vehicle: text("vehicle").notNull().default("Motor Bak"),
    isActive: boolean("is_active").notNull().default(true),
    isSharingLocation: boolean("is_sharing_location").notNull().default(false),
    lastLat: doublePrecision("last_lat"),
    lastLng: doublePrecision("last_lng"),
    lastLocationAt: timestamp("last_location_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("couriers_zone_idx").on(t.zone)],
);

export const courierAvailability = pgTable(
  "courier_availability",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courierId: uuid("courier_id")
      .notNull()
      .references(() => couriers.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    slot: text("slot").notNull(),
    maxOrders: integer("max_orders").notNull().default(3),
    isAvailable: boolean("is_available").notNull().default(true),
  },
  (t) => [
    uniqueIndex("courier_avail_unique").on(t.courierId, t.date, t.slot),
    check("courier_avail_max_check", sql`${t.maxOrders} > 0`),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    requestKey: uuid("request_key").notNull(),
    service: text("service").notNull(),
    date: text("date").notNull(),
    slot: text("slot").notNull(),
    officialDate: text("official_date"),
    officialSlot: text("official_slot"),
    zone: text("zone").notNull().default("Kota Padang"),
    routeOrder: integer("route_order"),
    courierId: uuid("courier_id").references(() => couriers.id, {
      onDelete: "set null",
    }),
    address: text("address").notNull(),
    notes: text("notes").notNull().default(""),
    internalNotes: text("internal_notes").notNull().default(""),
    needsPinCorrection: boolean("needs_pin_correction").notNull().default(false),
    pinCorrectionNote: text("pin_correction_note").notNull().default(""),
    failureReason: text("failure_reason"),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    accuracy: doublePrecision("accuracy"),
    status: text("status").notNull().default("Diajukan"),
    fee: integer("fee").notNull(),
    courierFee: integer("courier_fee").notNull().default(6000),
    weighingStatus: text("weighing_status").notNull().default("none"),
    proposedWeight: doublePrecision("proposed_weight").notNull().default(0),
    proposedCash: integer("proposed_cash").notNull().default(0),
    proposedPoints: integer("proposed_points").notNull().default(0),
    actualWeight: doublePrecision("actual_weight").notNull().default(0),
    actualCash: integer("actual_cash").notNull().default(0),
    actualPoints: integer("actual_points").notNull().default(0),
    rating: integer("rating"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("order_request_unique").on(t.userId, t.requestKey),
    index("orders_user_id_idx").on(t.userId),
    index("orders_status_idx").on(t.status),
    index("orders_courier_id_idx").on(t.courierId),
    check("orders_service_check", sql`${t.service} IN ('Reguler', 'Terjadwal')`),
    check(
      "orders_status_check",
      sql`${t.status} IN ('Diajukan', 'Dikonfirmasi', 'Menuju lokasi', 'Sampah diambil', 'Penimbangan', 'Selesai', 'Dibatalkan', 'Gagal jemput')`,
    ),
    check("orders_fee_check", sql`${t.fee} >= 0`),
    check(
      "orders_rating_check",
      sql`${t.rating} IS NULL OR (${t.rating} >= 1 AND ${t.rating} <= 5)`,
    ),
  ],
);

export const orderAssignments = pgTable(
  "order_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    courierId: uuid("courier_id")
      .notNull()
      .references(() => couriers.id, { onDelete: "cascade" }),
    previousCourierId: uuid("previous_courier_id").references(() => couriers.id, {
      onDelete: "set null",
    }),
    assignedBy: uuid("assigned_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("order_assignments_order_id_idx").on(t.orderId)],
);

export const scheduleProposals = pgTable(
  "schedule_proposals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    proposedDate: text("proposed_date").notNull(),
    proposedSlot: text("proposed_slot").notNull(),
    reason: text("reason").notNull().default(""),
    status: text("status").notNull().default("Menunggu"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    proposedBy: uuid("proposed_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("schedule_proposals_order_id_idx").on(t.orderId),
    check(
      "schedule_proposals_status_check",
      sql`${t.status} IN ('Menunggu', 'Diterima', 'Ditolak', 'Kedaluwarsa')`,
    ),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    materialId: text("material_id")
      .notNull()
      .references(() => wasteMaterials.id),
    estimatedWeight: doublePrecision("estimated_weight").notNull(),
    actualWeight: doublePrecision("actual_weight"),
    priceSnapshot: integer("price_snapshot").notNull(),
    pointsSnapshot: integer("points_snapshot").notNull(),
  },
  (t) => [
    index("order_items_order_id_idx").on(t.orderId),
    check("order_items_est_weight_check", sql`${t.estimatedWeight} > 0`),
  ],
);

export const events = pgTable(
  "order_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason").notNull().default(""),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("order_events_order_id_idx").on(t.orderId)],
);

export const claims = pgTable(
  "mission_claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    missionId: text("mission_id")
      .notNull()
      .references(() => missionDefinitions.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("claim_unique").on(t.userId, t.missionId)],
);

export const ledger = pgTable(
  "wallet_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reference: text("reference").notNull(),
    title: text("title").notNull(),
    points: integer("points").notNull().default(0),
    cash: integer("cash").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("wallet_ledger_reference_unique").on(t.reference),
    index("wallet_ledger_user_id_idx").on(t.userId),
  ],
);

export const tickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    message: text("message").notNull(),
    adminReply: text("admin_reply").notNull().default(""),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    status: text("status").notNull().default("Terbuka"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("support_tickets_user_id_idx").on(t.userId),
    check(
      "support_tickets_status_check",
      sql`${t.status} IN ('Terbuka', 'Diproses', 'Selesai')`,
    ),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    sender: text("sender").notNull().default("sistem"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("notifications_user_id_idx").on(t.userId),
    check("notifications_sender_check", sql`${t.sender} IN ('sistem', 'driver')`),
  ],
);

export const ewalletTransactions = pgTable(
  "ewallet_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    phoneNumber: text("phone_number").notNull(),
    kind: text("kind").notNull(),
    pointsUsed: integer("points_used").notNull().default(0),
    amountIdr: integer("amount_idr").notNull(),
    status: text("status").notNull().default("Berhasil (Beta)"),
    reference: text("reference").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("ewallet_tx_reference_unique").on(t.reference),
    index("ewallet_tx_user_id_idx").on(t.userId),
    check(
      "ewallet_tx_provider_check",
      sql`${t.provider} IN ('GoPay', 'OVO', 'DANA', 'ShopeePay')`,
    ),
    check(
      "ewallet_tx_kind_check",
      sql`${t.kind} IN ('redeem_points', 'withdraw_cash')`,
    ),
    check("ewallet_tx_amount_check", sql`${t.amountIdr} > 0`),
  ],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    threadKey: text("thread_key").notNull(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    senderRole: text("sender_role").notNull(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recipientRole: text("recipient_role").notNull(),
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("chat_messages_thread_key_idx").on(t.threadKey),
    index("chat_messages_sender_id_idx").on(t.senderId),
    index("chat_messages_recipient_id_idx").on(t.recipientId),
    check(
      "chat_messages_sender_role_check",
      sql`${t.senderRole} IN ('customer', 'courier', 'operator')`,
    ),
    check(
      "chat_messages_recipient_role_check",
      sql`${t.recipientRole} IN ('customer', 'courier', 'operator')`,
    ),
  ],
);


































































