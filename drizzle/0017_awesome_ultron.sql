ALTER TABLE "expenses" ADD COLUMN "occurred_on" date;--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "occurred_time" time(0);--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_occurred_check" CHECK ("expenses"."occurred_time" IS NULL OR "expenses"."occurred_on" IS NOT NULL);