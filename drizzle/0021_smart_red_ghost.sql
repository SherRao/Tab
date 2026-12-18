CREATE TABLE "releases" (
	"id" serial PRIMARY KEY NOT NULL,
	"version" text NOT NULL,
	"announced_at" timestamp NOT NULL,
	"email_cursor" integer DEFAULT 0 NOT NULL,
	"emails_done_at" timestamp,
	CONSTRAINT "releases_version_unique" UNIQUE("version")
);
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_reference_check";--> statement-breakpoint
ALTER TABLE "notifications" ALTER COLUMN "event_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "release_id" integer;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_release_id_releases_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."releases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_user_release_unique" ON "notifications" USING btree ("user_id","release_id") WHERE "notifications"."release_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_reference_check" CHECK (("notifications"."type" NOT IN ('claim_requested', 'claim_approved', 'claim_denied') OR "notifications"."claim_id" IS NOT NULL) AND ("notifications"."type" <> 'payment_recorded' OR "notifications"."payment_id" IS NOT NULL) AND (("notifications"."type" = 'release') = ("notifications"."release_id" IS NOT NULL)) AND ("notifications"."type" = 'release' OR "notifications"."event_id" IS NOT NULL));