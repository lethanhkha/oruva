CREATE TABLE "habit_streak_freezes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"habit_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"freeze_date" date NOT NULL,
	"month_key" varchar(7) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "habit_streak_freezes" ADD CONSTRAINT "habit_streak_freezes_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "public"."habits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habit_streak_freezes" ADD CONSTRAINT "habit_streak_freezes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "habit_streak_freezes_habit_date_unique" ON "habit_streak_freezes" USING btree ("habit_id","freeze_date");--> statement-breakpoint
CREATE INDEX "habit_streak_freezes_user_month_idx" ON "habit_streak_freezes" USING btree ("user_id","month_key");--> statement-breakpoint
CREATE INDEX "habit_streak_freezes_user_habit_idx" ON "habit_streak_freezes" USING btree ("user_id","habit_id");