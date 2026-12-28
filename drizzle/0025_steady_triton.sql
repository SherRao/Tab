ALTER TABLE "participants" ADD COLUMN "invited_user_id" integer;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_invited_user_id_users_id_fk" FOREIGN KEY ("invited_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "participants_invited_user_unique" ON "participants" USING btree ("event_id","invited_user_id") WHERE invited_user_id is not null;--> statement-breakpoint
CREATE INDEX "participants_invited_user_idx" ON "participants" USING btree ("invited_user_id");--> statement-breakpoint
CREATE INDEX "participants_email_idx" ON "participants" USING btree ("email");