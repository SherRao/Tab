CREATE TABLE "payment_handles" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"service" text NOT NULL,
	"label" text,
	"handle" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payment_handles" ADD CONSTRAINT "payment_handles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payment_handles_user_service_unique" ON "payment_handles" USING btree ("user_id","service");