CREATE TABLE "ai_coach_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"report_date" date NOT NULL,
	"window_days" integer DEFAULT 21 NOT NULL,
	"source" varchar(16) DEFAULT 'fallback' NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_coach_reports" ADD CONSTRAINT "ai_coach_reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ai_coach_reports_user_date_window_unique" ON "ai_coach_reports" USING btree ("user_id","report_date","window_days");--> statement-breakpoint
CREATE INDEX "ai_coach_reports_user_idx" ON "ai_coach_reports" USING btree ("user_id");