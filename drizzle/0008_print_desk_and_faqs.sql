CREATE TYPE "public"."print_job_status" AS ENUM('sent', 'printing', 'ready', 'claimed', 'declined', 'expired');--> statement-breakpoint
ALTER TYPE "public"."service_kind" ADD VALUE 'print';--> statement-breakpoint
CREATE TABLE "print_file" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"chunks" smallint NOT NULL,
	"pages" integer,
	"completed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "print_file_chunk" (
	"file_id" uuid NOT NULL,
	"idx" smallint NOT NULL,
	"data" "bytea" NOT NULL,
	CONSTRAINT "print_file_chunk_file_id_idx_pk" PRIMARY KEY("file_id","idx")
);
--> statement-breakpoint
CREATE TABLE "print_job" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"file_id" uuid,
	"file_name" text NOT NULL,
	"file_expires_at" timestamp with time zone NOT NULL,
	"file_pages" integer NOT NULL,
	"page_range" text DEFAULT '' NOT NULL,
	"pages" integer NOT NULL,
	"copies" smallint NOT NULL,
	"option" text NOT NULL,
	"unit_price" integer NOT NULL,
	"unit_discount" integer NOT NULL,
	"total" integer NOT NULL,
	"member" boolean NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" "print_job_status" DEFAULT 'sent' NOT NULL,
	"reply" text,
	"handled_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "faq" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "print_file" ADD CONSTRAINT "print_file_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "print_file_chunk" ADD CONSTRAINT "print_file_chunk_file_id_print_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."print_file"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_service_id_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."service"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_file_id_print_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."print_file"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_handled_by_user_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faq" ADD CONSTRAINT "faq_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "print_file_expires_idx" ON "print_file" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "print_file_user_idx" ON "print_file" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "print_job_service_idx" ON "print_job" USING btree ("service_id","created_at");--> statement-breakpoint
CREATE INDEX "print_job_user_idx" ON "print_job" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "print_job_status_idx" ON "print_job" USING btree ("status");--> statement-breakpoint
CREATE INDEX "faq_published_idx" ON "faq" USING btree ("published");