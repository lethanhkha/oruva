import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { getDb } from '../db/client.js';
import { habitLogs, habits, pushSubscriptions, users } from '../db/schema.js';

export type StoredPushSubscription = {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type UpsertPushSubscriptionInput = {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string | null;
};

export type ReminderHabitCandidate = {
  habitId: string;
  habitName: string;
  scheduleDays: number[];
  reminderTime: string;
  userId: string;
  userTimezone: string;
  userDisplayName: string;
};

export interface PushRepository {
  listByUser(userId: string): Promise<StoredPushSubscription[]>;
  upsert(input: UpsertPushSubscriptionInput): Promise<StoredPushSubscription>;
  deleteByEndpointForUser(userId: string, endpoint: string): Promise<boolean>;
  deleteAllForUser(userId: string): Promise<number>;
  deleteByEndpoint(endpoint: string): Promise<void>;
  listActiveReminderCandidates(): Promise<ReminderHabitCandidate[]>;
  isHabitCompletedOnDate(habitId: string, logDate: string): Promise<boolean>;
}

function mapRow(row: typeof pushSubscriptions.$inferSelect): StoredPushSubscription {
  return {
    id: row.id,
    userId: row.userId,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    userAgent: row.userAgent ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createDrizzlePushRepository(): PushRepository {
  return {
    async listByUser(userId) {
      const db = getDb();
      const rows = await db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId))
        .orderBy(desc(pushSubscriptions.updatedAt));

      return rows.map(mapRow);
    },

    async upsert(input) {
      const db = getDb();
      const now = new Date();
      const [row] = await db
        .insert(pushSubscriptions)
        .values({
          userId: input.userId,
          endpoint: input.endpoint,
          p256dh: input.p256dh,
          auth: input.auth,
          userAgent: input.userAgent,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [pushSubscriptions.endpoint],
          set: {
            userId: input.userId,
            p256dh: input.p256dh,
            auth: input.auth,
            userAgent: input.userAgent,
            updatedAt: now,
          },
        })
        .returning();

      return mapRow(row!);
    },

    async deleteByEndpointForUser(userId, endpoint) {
      const db = getDb();
      const deleted = await db
        .delete(pushSubscriptions)
        .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)))
        .returning({ id: pushSubscriptions.id });

      return deleted.length > 0;
    },

    async deleteAllForUser(userId) {
      const db = getDb();
      const deleted = await db
        .delete(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId))
        .returning({ id: pushSubscriptions.id });

      return deleted.length;
    },

    async deleteByEndpoint(endpoint) {
      const db = getDb();
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
    },

    async listActiveReminderCandidates() {
      const db = getDb();
      const rows = await db
        .select({
          habitId: habits.id,
          habitName: habits.name,
          scheduleDays: habits.scheduleDays,
          reminderTime: habits.reminderTime,
          userId: users.id,
          userTimezone: users.timezone,
          userDisplayName: users.displayName,
        })
        .from(habits)
        .innerJoin(users, eq(habits.userId, users.id))
        .where(and(eq(habits.isArchived, false), isNotNull(habits.reminderTime)));

      return rows
        .filter((r): r is typeof r & { reminderTime: string } => r.reminderTime !== null)
        .map((r) => ({
          habitId: r.habitId,
          habitName: r.habitName,
          scheduleDays: [...r.scheduleDays],
          reminderTime: r.reminderTime,
          userId: r.userId,
          userTimezone: r.userTimezone,
          userDisplayName: r.userDisplayName,
        }));
    },

    async isHabitCompletedOnDate(habitId, logDate) {
      const db = getDb();
      const rows = await db
        .select({ completed: habitLogs.completed })
        .from(habitLogs)
        .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.logDate, logDate)))
        .limit(1);

      return rows[0]?.completed === true;
    },
  };
}
