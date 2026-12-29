import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  time,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
// Relative, because drizzle-kit loads this file too.
import { PAYMENT_SERVICES } from "../lib/payment-handle-rules";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    username: text("username").notNull(),
    displayName: text("display_name").notNull(),
    /**
     * Chosen picture: null is the generated identicon, `preset:<slug>` a preset,
     * `upload:<key>` an upload (see `src/lib/avatars.ts`).
     */
    avatar: text("avatar"),
    /** ISO code that pre-fills a new tab's currency (see `src/lib/currency.ts`). */
    currency: text("currency").notNull().default("CAD"),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    uniqueIndex("users_username_unique").on(t.username),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("sessions_token_hash_unique").on(t.tokenHash)],
);

export const IDENTITY_PROVIDERS = ["google"] as const;

/** An outside account (Google) that signs in to a Tab account, keyed by the provider's own id. */
export const userIdentities = pgTable(
  "user_identities",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: IDENTITY_PROVIDERS }).notNull(),
    /** The provider's permanent account id (Google's `sub`). */
    subject: text("subject").notNull(),
    /** The provider's email when last seen. For display only; never used to find the account. */
    email: text("email").notNull(),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    uniqueIndex("user_identities_provider_subject_unique").on(t.provider, t.subject),
    uniqueIndex("user_identities_user_provider_unique").on(t.userId, t.provider),
  ],
);

/** How an account likes to be paid: at most one handle per service, shown only to whoever owes them. */
export const paymentHandles = pgTable(
  "payment_handles",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    service: text("service", { enum: PAYMENT_SERVICES }).notNull(),
    /** The service's name when `service` is `other`; null otherwise. */
    label: text("label"),
    handle: text("handle").notNull(),
  },
  (t) => [uniqueIndex("payment_handles_user_service_unique").on(t.userId, t.service)],
);

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    shareToken: text("share_token").notNull().unique(),
    // RESTRICT: an account that owns a tab can't be deleted (see account deletion).
    ownerId: integer("owner_id").references(() => users.id, {
      onDelete: "restrict",
    }),
    // Optional calendar days the event took place: a single day sets only
    // startsOn; a range sets both with endsOn after startsOn.
    startsOn: date("starts_on", { mode: "string" }),
    endsOn: date("ends_on", { mode: "string" }),
    /** Optional plain-text description, up to 500 characters (see `src/lib/event-description.ts`). */
    description: text("description"),
    /** Settle-up suggests the fewest transfers when on; direct pairwise debts when off. */
    simplifyDebts: boolean("simplify_debts").notNull().default(true),
    /** ISO code every amount on the tab is in, as integer minor units (see `src/lib/currency.ts`). */
    currency: text("currency").notNull().default("CAD"),
    /** Not ready to pay: no suggested transfers and no new payments. Set by the owner. */
    draft: boolean("draft").notNull().default(false),
    /** Closed: nothing that moves money changes until the owner reopens it. Never on with `draft`. */
    settled: boolean("settled").notNull().default(false),
    /** When anything on the tab last changed (`touchEvent`). Milliseconds, to compare as a JS date. */
    lastActivityAt: timestamp("last_activity_at", { precision: 3 })
      .notNull()
      .defaultNow()
      .$defaultFn(() => new Date()),
    /** When its owner was told it will settle itself; void once `lastActivityAt` is later. */
    settleWarnedAt: timestamp("settle_warned_at", { precision: 3 }),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    check(
      "events_dates_check",
      sql`${t.endsOn} IS NULL OR (${t.startsOn} IS NOT NULL AND ${t.endsOn} > ${t.startsOn})`,
    ),
  ],
);

export const groups = pgTable("groups", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});

export const participants = pgTable(
  "participants",
  {
    id: serial("id").primaryKey(),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    /**
     * The account that was added and hasn't accepted yet. It grants nothing:
     * only `userId` puts an account on the tab.
     */
    invitedUserId: integer("invited_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    email: text("email"),
    invitedAt: timestamp("invited_at"),
    addedAt: timestamp("added_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    index("participants_event_idx").on(t.eventId),
    uniqueIndex("participants_user_unique")
      .on(t.eventId, t.userId)
      .where(sql`user_id is not null`),
    uniqueIndex("participants_invited_user_unique")
      .on(t.eventId, t.invitedUserId)
      .where(sql`invited_user_id is not null`),
    index("participants_invited_user_idx").on(t.invitedUserId),
    index("participants_email_idx").on(t.email),
  ],
);

export const AUTH_TOKEN_PURPOSES = ["signin", "invite", "google_signup"] as const;
export type AuthTokenPurpose = (typeof AUTH_TOKEN_PURPOSES)[number];

export const participantGroup = pgTable(
  "participantGroup",
  {
    participantId: integer("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.participantId, t.groupId] })],
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    purpose: text("purpose", { enum: AUTH_TOKEN_PURPOSES }).notNull(),
    participantId: integer("participant_id").references(() => participants.id, {
      onDelete: "cascade",
    }),
    /** Set on `google_signup` tokens: the identity the new account is connected to. */
    provider: text("provider", { enum: IDENTITY_PROVIDERS }),
    subject: text("subject"),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("auth_tokens_token_hash_unique").on(t.tokenHash)],
);

/** One row per receipt photo sent to be read, kept to count against the scan limits. */
export const receiptScans = pgTable(
  "receipt_scans",
  {
    id: serial("id").primaryKey(),
    /** Null once the account is gone; the scan still counts for the month. */
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("receipt_scans_created_at_idx").on(t.createdAt)],
);

export const CLAIM_STATUSES = ["pending", "approved", "denied"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export const participantClaims = pgTable(
  "participant_claims",
  {
    id: serial("id").primaryKey(),
    participantId: integer("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    requesterUserId: integer("requester_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status", { enum: CLAIM_STATUSES }).notNull().default("pending"),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
    decidedAt: timestamp("decided_at"),
  },
  (t) => [
    index("participant_claims_participant_idx").on(t.participantId),
    uniqueIndex("participant_claims_pending_unique")
      .on(t.participantId, t.requesterUserId)
      .where(sql`status = 'pending'`),
  ],
);

export const SPLIT_MODES = ["itemized", "even"] as const;
export type SplitMode = (typeof SPLIT_MODES)[number];

export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    payerId: integer("payer_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    description: text("description"),
    taxCents: integer("tax_cents").notNull().default(0),
    tipCents: integer("tip_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    splitMode: text("split_mode", { enum: SPLIT_MODES }).notNull().default("itemized"),
    /** When the purchase happened, by the merchant's clock; a time needs a date. */
    occurredOn: date("occurred_on", { mode: "string" }),
    occurredTime: time("occurred_time", { precision: 0 }),
    /** When the receipt was entered into Tab. */
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    index("expenses_event_idx").on(t.eventId),
    check("expenses_occurred_check", sql`${t.occurredTime} IS NULL OR ${t.occurredOn} IS NOT NULL`),
  ],
);

export const lineItems = pgTable(
  "line_items",
  {
    id: serial("id").primaryKey(),
    expenseId: integer("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    amountCents: integer("amount_cents").notNull(),
    quantity: integer("quantity").notNull().default(0),
  },
  (t) => [index("line_items_expense_idx").on(t.expenseId)],
);

export const WEIGHT_TYPES = ["equal", "percent", "amount"] as const;
export type WeightType = (typeof WEIGHT_TYPES)[number];

export const expenseShares = pgTable(
  "expense_shares",
  {
    id: serial("id").primaryKey(),
    expenseId: integer("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    participantId: integer("participant_id").references(() => participants.id, {
      onDelete: "cascade",
    }),
    groupId: integer("group_id").references(() => groups.id, {
      onDelete: "set null",
    }),
    lineItemId: integer("line_item_id").references(() => lineItems.id, {
      onDelete: "cascade",
    }),
    weightType: text("weight_type", { enum: WEIGHT_TYPES }).notNull(),
    weightValue: integer("weight_value").notNull(),
    // Units this participant had of the line item, for per-unit splits. Null
    // on total-level rows and on item rows for lines without a quantity.
    quantity: integer("quantity"),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    index("expense_shares_expense_idx").on(t.expenseId),
    index("expense_shares_line_item_idx").on(t.lineItemId),
    uniqueIndex("expense_shares_unique_idx").on(
      t.expenseId,
      t.lineItemId,
      t.participantId,
      t.groupId,
    ),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    fromParticipantId: integer("from_participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    toParticipantId: integer("to_participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    amountCents: integer("amount_cents").notNull(),
    note: text("note"),
    // Who wrote the row. NULL on rows that predate tracking means "the payer".
    recordedByUserId: integer("recorded_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("payments_event_idx").on(t.eventId)],
);

export const NOTIFICATION_TYPES = [
  "added_to_tab",
  "claim_requested",
  "claim_approved",
  "claim_denied",
  "payment_recorded",
  "tab_ready",
  "tab_settling",
  "release",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * A Tab release that was announced, once per version. No copy is stored: the
 * headline and sentences are read from `releaseNotes` by version.
 */
export const releases = pgTable("releases", {
  id: serial("id").primaryKey(),
  version: text("version").notNull().unique(),
  /** When the in-app fan-out ran; accounts created later are not notified. */
  announcedAt: timestamp("announced_at").notNull(),
  /** Highest user id already handled for release email. */
  emailCursor: integer("email_cursor").notNull().default(0),
  /** Null while release emails remain to be sent. */
  emailsDoneAt: timestamp("emails_done_at"),
});

/**
 * One in-app notification for one recipient. It stores references, never
 * rendered text: names, the tab's name, and the amount are read live.
 */
export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    /** The recipient. */
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type", { enum: NOTIFICATION_TYPES }).notNull(),
    /** The tab it's about; null only for a release. */
    eventId: integer("event_id").references(() => events.id, { onDelete: "cascade" }),
    /** Who did it; null once that account is gone. */
    actorUserId: integer("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    claimId: integer("claim_id").references(() => participantClaims.id, {
      onDelete: "cascade",
    }),
    paymentId: integer("payment_id").references(() => payments.id, {
      onDelete: "cascade",
    }),
    releaseId: integer("release_id").references(() => releases.id, {
      onDelete: "cascade",
    }),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at")
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    index("notifications_user_created_idx").on(t.userId, t.createdAt),
    index("notifications_claim_idx").on(t.claimId),
    check(
      "notifications_reference_check",
      sql`(${t.type} NOT IN ('claim_requested', 'claim_approved', 'claim_denied') OR ${t.claimId} IS NOT NULL) AND (${t.type} <> 'payment_recorded' OR ${t.paymentId} IS NOT NULL) AND ((${t.type} = 'release') = (${t.releaseId} IS NOT NULL)) AND (${t.type} = 'release' OR ${t.eventId} IS NOT NULL)`,
    ),
    uniqueIndex("notifications_user_release_unique")
      .on(t.userId, t.releaseId)
      .where(sql`${t.releaseId} IS NOT NULL`),
  ],
);

export const NOTIFICATION_CATEGORIES = [
  "added",
  "claim_requests",
  "claim_answers",
  "payments",
  "releases",
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

/** A user's channel choices for one category; a missing row means the category's defaults. */
export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category", { enum: NOTIFICATION_CATEGORIES }).notNull(),
    inApp: boolean("in_app").notNull(),
    email: boolean("email").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.category] })],
);

export const eventsRelations = relations(events, ({ many, one }) => ({
  participants: many(participants),
  expenses: many(expenses),
  payments: many(payments),
  owner: one(users, {
    fields: [events.ownerId],
    references: [users.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  event: one(events, { fields: [payments.eventId], references: [events.id] }),
  fromParticipant: one(participants, {
    fields: [payments.fromParticipantId],
    references: [participants.id],
    relationName: "paymentsFrom",
  }),
  toParticipant: one(participants, {
    fields: [payments.toParticipantId],
    references: [participants.id],
    relationName: "paymentsTo",
  }),
}));

export const participantsRelations = relations(participants, ({ one }) => ({
  event: one(events, {
    fields: [participants.eventId],
    references: [events.id],
  }),
  user: one(users, {
    fields: [participants.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  ownedEvents: many(events),
  participations: many(participants),
  identities: many(userIdentities),
}));

export const userIdentitiesRelations = relations(userIdentities, ({ one }) => ({
  user: one(users, {
    fields: [userIdentities.userId],
    references: [users.id],
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const expensesRelations = relations(expenses, ({ one, many }) => ({
  event: one(events, { fields: [expenses.eventId], references: [events.id] }),
  payer: one(participants, {
    fields: [expenses.payerId],
    references: [participants.id],
  }),
  lineItems: many(lineItems),
  expenseShares: many(expenseShares),
}));

export const lineItemsRelations = relations(lineItems, ({ one, many }) => ({
  expense: one(expenses, {
    fields: [lineItems.expenseId],
    references: [expenses.id],
  }),
  shares: many(expenseShares),
}));

export const expenseSharesRelations = relations(expenseShares, ({ one }) => ({
  expense: one(expenses, {
    fields: [expenseShares.expenseId],
    references: [expenses.id],
  }),
  participant: one(participants, {
    fields: [expenseShares.participantId],
    references: [participants.id],
  }),
  group: one(groups, {
    fields: [expenseShares.groupId],
    references: [groups.id],
  }),
  lineItem: one(lineItems, {
    fields: [expenseShares.lineItemId],
    references: [lineItems.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
  event: one(events, {
    fields: [notifications.eventId],
    references: [events.id],
  }),
  claim: one(participantClaims, {
    fields: [notifications.claimId],
    references: [participantClaims.id],
  }),
  payment: one(payments, {
    fields: [notifications.paymentId],
    references: [payments.id],
  }),
  release: one(releases, {
    fields: [notifications.releaseId],
    references: [releases.id],
  }),
}));

export const releasesRelations = relations(releases, ({ many }) => ({
  notifications: many(notifications),
}));

export const notificationPreferencesRelations = relations(notificationPreferences, ({ one }) => ({
  user: one(users, {
    fields: [notificationPreferences.userId],
    references: [users.id],
  }),
}));

export const groupsRelations = relations(groups, ({ one, many }) => ({
  event: one(events, {
    fields: [groups.eventId],
    references: [events.id],
  }),
  members: many(participantGroup),
}));
