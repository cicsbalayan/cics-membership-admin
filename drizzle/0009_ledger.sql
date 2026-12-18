CREATE TABLE "ledger_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_id" text,
	"actor_name" text NOT NULL,
	"action" text NOT NULL,
	"transaction_id" uuid,
	"summary" text NOT NULL,
	"before" jsonb,
	"after" jsonb
);
--> statement-breakpoint
CREATE TABLE "ledger_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"held_on" date NOT NULL,
	"ends_on" date,
	"description" text,
	"academic_year" integer GENERATED ALWAYS AS ((CASE WHEN EXTRACT(MONTH FROM held_on) >= 8 THEN EXTRACT(YEAR FROM held_on)::int ELSE EXTRACT(YEAR FROM held_on)::int - 1 END)) STORED NOT NULL,
	"term" text GENERATED ALWAYS AS ((CASE WHEN EXTRACT(MONTH FROM held_on) >= 8 THEN 'first' WHEN EXTRACT(MONTH FROM held_on) <= 5 THEN 'second' ELSE 'summer' END)) STORED NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ledger_event_dates_ordered" CHECK ("ledger_event"."ends_on" IS NULL OR "ledger_event"."ends_on" >= "ledger_event"."held_on")
);
--> statement-breakpoint
CREATE TABLE "ledger_transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"occurred_on" date NOT NULL,
	"kind" text NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL,
	"amount_centavos" bigint NOT NULL,
	"counterparty" text,
	"reference" text,
	"receipt_url" text,
	"event_id" uuid,
	"payer_sr_codes" text[] DEFAULT '{}'::text[] NOT NULL,
	"academic_year" integer GENERATED ALWAYS AS ((CASE WHEN EXTRACT(MONTH FROM occurred_on) >= 8 THEN EXTRACT(YEAR FROM occurred_on)::int ELSE EXTRACT(YEAR FROM occurred_on)::int - 1 END)) STORED NOT NULL,
	"term" text GENERATED ALWAYS AS ((CASE WHEN EXTRACT(MONTH FROM occurred_on) >= 8 THEN 'first' WHEN EXTRACT(MONTH FROM occurred_on) <= 5 THEN 'second' ELSE 'summer' END)) STORED NOT NULL,
	"created_by" text,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ledger_transaction_amount_positive" CHECK ("ledger_transaction"."amount_centavos" > 0),
	CONSTRAINT "ledger_transaction_kind_valid" CHECK ("ledger_transaction"."kind" IN ('collection', 'expense'))
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "ledger_audit_log" ADD CONSTRAINT "ledger_audit_log_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_event" ADD CONSTRAINT "ledger_event_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transaction" ADD CONSTRAINT "ledger_transaction_event_id_ledger_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."ledger_event"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transaction" ADD CONSTRAINT "ledger_transaction_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transaction" ADD CONSTRAINT "ledger_transaction_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ledger_audit_created_idx" ON "ledger_audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "ledger_event_period_idx" ON "ledger_event" USING btree ("academic_year","term","held_on");--> statement-breakpoint
CREATE INDEX "ledger_transaction_period_idx" ON "ledger_transaction" USING btree ("academic_year","term","occurred_on");--> statement-breakpoint
CREATE INDEX "ledger_transaction_date_idx" ON "ledger_transaction" USING btree ("occurred_on");--> statement-breakpoint
CREATE INDEX "ledger_transaction_event_idx" ON "ledger_transaction" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "ledger_transaction_payers_idx" ON "ledger_transaction" USING gin ("payer_sr_codes");