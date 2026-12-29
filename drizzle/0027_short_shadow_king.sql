ALTER TABLE "events" ADD COLUMN "last_activity_at" timestamp (3) DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "settle_warned_at" timestamp (3);--> statement-breakpoint
-- A tab that's already here starts from its history: the last time a receipt, a
-- payment, or a person was added, or its own creation.
UPDATE "events" e
SET "last_activity_at" = GREATEST(
  e."created_at",
  (SELECT max(x."created_at") FROM "expenses" x WHERE x."event_id" = e."id"),
  (SELECT max(p."created_at") FROM "payments" p WHERE p."event_id" = e."id"),
  (SELECT max(m."added_at") FROM "participants" m WHERE m."event_id" = e."id")
);
