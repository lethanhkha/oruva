import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }),
    displayName: varchar('display_name', { length: 80 }).notNull(),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Ho_Chi_Minh'),
    themePreference: varchar('theme_preference', { length: 16 }).notNull().default('system'),
    avatarColor: varchar('avatar_color', { length: 24 }).notNull().default('emerald'),
    avatarEmoji: varchar('avatar_emoji', { length: 16 }),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('users_email_unique').on(table.email)],
);

export const authTokens = pgTable(
  'auth_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 32 }).notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('auth_tokens_token_hash_unique').on(table.tokenHash),
    index('auth_tokens_user_type_idx').on(table.userId, table.type),
  ],
);

export const oauthAccounts = pgTable(
  'oauth_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: varchar('provider', { length: 32 }).notNull(),
    providerAccountId: varchar('provider_account_id', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('oauth_accounts_provider_account_unique').on(
      table.provider,
      table.providerAccountId,
    ),
    index('oauth_accounts_user_id_idx').on(table.userId),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    userAgent: varchar('user_agent', { length: 255 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
  ],
);

export const habits = pgTable(
  'habits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 240 }),
    type: varchar('type', { length: 16 }).notNull().default('boolean'),
    targetValue: numeric('target_value', { precision: 12, scale: 2 }).notNull().default('1'),
    unit: varchar('unit', { length: 32 }),
    stepValue: numeric('step_value', { precision: 12, scale: 2 }).notNull().default('1'),
    scheduleDays: smallint('schedule_days').array().notNull(),
    frequencyType: varchar('frequency_type', { length: 16 }).notNull().default('specific_days'),
    weeklyTarget: smallint('weekly_target'),
    goalDirection: varchar('goal_direction', { length: 16 }).notNull().default('at_least'),
    category: varchar('category', { length: 24 }).notNull().default('general'),
    timeOfDay: varchar('time_of_day', { length: 16 }).notNull().default('anytime'),
    reminderTime: varchar('reminder_time', { length: 5 }),
    lastRemindedDate: date('last_reminded_date'),
    colorToken: varchar('color_token', { length: 24 }).notNull().default('emerald'),
    iconName: varchar('icon_name', { length: 40 }).notNull().default('check-circle-2'),
    sortOrder: integer('sort_order').notNull().default(0),
    isArchived: boolean('is_archived').notNull().default(false),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('habits_user_active_idx').on(
      table.userId,
      table.isArchived,
      table.sortOrder,
      table.createdAt,
    ),
    check('habits_target_value_positive', sql`${table.targetValue} > 0`),
    check('habits_step_value_positive', sql`${table.stepValue} > 0`),
    check('habits_schedule_days_non_empty', sql`cardinality(${table.scheduleDays}) > 0`),
  ],
);

export const habitLogs = pgTable(
  'habit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    habitId: uuid('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    logDate: date('log_date').notNull(),
    value: numeric('value', { precision: 12, scale: 2 }).notNull().default('0'),
    targetSnapshot: numeric('target_snapshot', { precision: 12, scale: 2 }).notNull().default('1'),
    completed: boolean('completed').notNull().default(false),
    note: varchar('note', { length: 240 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('habit_logs_habit_date_unique').on(table.habitId, table.logDate),
    index('habit_logs_user_date_idx').on(table.userId, table.logDate),
    check('habit_logs_value_non_negative', sql`${table.value} >= 0`),
  ],
);

export const habitStreakFreezes = pgTable(
  'habit_streak_freezes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    habitId: uuid('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    freezeDate: date('freeze_date').notNull(),
    monthKey: varchar('month_key', { length: 7 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('habit_streak_freezes_habit_date_unique').on(table.habitId, table.freezeDate),
    index('habit_streak_freezes_user_month_idx').on(table.userId, table.monthKey),
    index('habit_streak_freezes_user_habit_idx').on(table.userId, table.habitId),
  ],
);

export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: varchar('endpoint', { length: 2048 }).notNull(),
    p256dh: varchar('p256dh', { length: 512 }).notNull(),
    auth: varchar('auth', { length: 512 }).notNull(),
    userAgent: varchar('user_agent', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('push_subscriptions_endpoint_unique').on(table.endpoint),
    index('push_subscriptions_user_id_idx').on(table.userId),
  ],
);

export const aiCoachReports = pgTable(
  'ai_coach_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reportDate: date('report_date').notNull(),
    windowDays: integer('window_days').notNull().default(21),
    source: varchar('source', { length: 16 }).notNull().default('fallback'),
    payload: jsonb('payload').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ai_coach_reports_user_date_window_unique').on(
      table.userId,
      table.reportDate,
      table.windowDays,
    ),
    index('ai_coach_reports_user_idx').on(table.userId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type SessionRow = typeof sessions.$inferSelect;
export type AuthTokenRow = typeof authTokens.$inferSelect;
export type OAuthAccountRow = typeof oauthAccounts.$inferSelect;
export type HabitRow = typeof habits.$inferSelect;
export type HabitLogRow = typeof habitLogs.$inferSelect;
export type HabitStreakFreezeRow = typeof habitStreakFreezes.$inferSelect;
export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect;
export type AiCoachReportRow = typeof aiCoachReports.$inferSelect;
