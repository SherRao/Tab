ALTER TABLE "events" ADD COLUMN "starts_on" date;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "ends_on" date;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_dates_check" CHECK ("events"."ends_on" IS NULL OR ("events"."starts_on" IS NOT NULL AND "events"."ends_on" > "events"."starts_on"));