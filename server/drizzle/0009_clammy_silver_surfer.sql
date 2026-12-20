ALTER TABLE "habits" ADD COLUMN "frequency_type" varchar(16) DEFAULT 'specific_days' NOT NULL;--> statement-breakpoint
ALTER TABLE "habits" ADD COLUMN "weekly_target" smallint;--> statement-breakpoint
ALTER TABLE "habits" ADD COLUMN "goal_direction" varchar(16) DEFAULT 'at_least' NOT NULL;--> statement-breakpoint
ALTER TABLE "habits" ADD COLUMN "category" varchar(24) DEFAULT 'general' NOT NULL;