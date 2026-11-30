CREATE TABLE "site_service" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"icon" text DEFAULT 'link' NOT NULL,
	"url" text,
	"status" "service_status" DEFAULT 'hidden' NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_service" ADD CONSTRAINT "site_service_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_service_status_idx" ON "site_service" USING btree ("status");--> statement-breakpoint
-- The four services the website listed in code before this table existed.
INSERT INTO "site_service" ("title", "description", "icon", "url", "status", "position") VALUES
	('Guide Gave Me You!', 'A dedicated support system for students, providing guidance and assistance throughout their academic journey.', 'support', 'https://guide-gave-me-you.vercel.app', 'live', 0),
	('Membership Application', 'Apply for CICS membership through the CICS Membership app for Android and iPhone. Open to every CICS student for a ₱50 membership fee.', 'enrollment', '/membership', 'live', 1),
	('Project C.L.E.A.R', 'A transparent and efficient system for managing student funds and expenses, ensuring clarity and accountability.', 'library', 'https://cics-project-clear.vercel.app', 'live', 2),
	('Dp Blast Generator', 'Put your photo in your organization''s official frame and get a ready-to-post caption for campus events and campaigns.', 'photo', 'https://db-blast-generator.vercel.app', 'live', 3);
