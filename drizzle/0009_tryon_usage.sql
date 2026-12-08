CREATE TABLE "tryon_usage" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"count" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "tryon_usage_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "tryon_usage" ADD CONSTRAINT "tryon_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;