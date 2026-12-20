import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type {
  HabitCategory,
  HabitColorToken,
  HabitFrequencyType,
  HabitGoalDirection,
  HabitIconName,
  HabitTimeOfDay,
  HabitType,
} from '@oruva/shared';
import { getDb } from '../db/client.js';
import { habitLogs, habits, habitStreakFreezes } from '../db/schema.js';

type DbExecutor = ReturnType<typeof getDb>;

export type StoredHabit = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  type: HabitType;
  targetValue: number;
  unit: string | null;
  stepValue: number;
  scheduleDays: number[];
  frequencyType: HabitFrequencyType;
  weeklyTarget: number | null;
  goalDirection: HabitGoalDirection;
  category: HabitCategory;
  timeOfDay: HabitTimeOfDay;
  reminderTime: string | null;
  colorToken: HabitColorToken;
  iconName: HabitIconName;
  sortOrder: number;
  isArchived: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type StoredHabitLog = {
  id: string;
  habitId: string;
  userId: string;
  logDate: string;
  value: number;
  targetSnapshot: number;
  completed: boolean;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type StoredStreakFreeze = {
  id: string;
  habitId: string;
  userId: string;
  freezeDate: string;
  monthKey: string;
  createdAt: Date;
};

export type CreateStreakFreezeRecordInput = {
  habitId: string;
  userId: string;
  freezeDate: string;
  monthKey: string;
};

export type CreateHabitRecordInput = {
  userId: string;
  name: string;
  description: string | null;
  type: HabitType;
  targetValue: number;
  unit: string | null;
  stepValue: number;
  scheduleDays: number[];
  frequencyType?: HabitFrequencyType;
  weeklyTarget?: number | null;
  goalDirection?: HabitGoalDirection;
  category?: HabitCategory;
  timeOfDay: HabitTimeOfDay;
  reminderTime?: string | null;
  colorToken: HabitColorToken;
  iconName: HabitIconName;
  sortOrder?: number;
  isArchived?: boolean;
  archivedAt?: Date | null;
};

export type UpdateHabitRecordInput = {
  name?: string;
  description?: string | null;
  targetValue?: number;
  unit?: string | null;
  stepValue?: number;
  scheduleDays?: number[];
  frequencyType?: HabitFrequencyType;
  weeklyTarget?: number | null;
  goalDirection?: HabitGoalDirection;
  category?: HabitCategory;
  timeOfDay?: HabitTimeOfDay;
  reminderTime?: string | null;
  colorToken?: HabitColorToken;
  iconName?: HabitIconName;
  sortOrder?: number;
};

export type UpsertHabitLogRecordInput = {
  habitId: string;
  userId: string;
  logDate: string;
  value: number;
  targetSnapshot: number;
  completed: boolean;
  note?: string | null;
};

export interface HabitRepository {
  listHabitsByUser(userId: string, archived: boolean): Promise<StoredHabit[]>;
  findHabitByIdForUser(userId: string, habitId: string): Promise<StoredHabit | null>;
  createHabit(input: CreateHabitRecordInput): Promise<StoredHabit>;
  updateHabit(
    userId: string,
    habitId: string,
    input: UpdateHabitRecordInput,
  ): Promise<StoredHabit | null>;
  setHabitArchived(userId: string, habitId: string, archived: boolean): Promise<StoredHabit | null>;
  deleteHabit(userId: string, habitId: string): Promise<boolean>;
  reorderHabits(userId: string, habitIds: string[]): Promise<void>;
  findLogsByHabitIds(userId: string, habitIds: string[]): Promise<StoredHabitLog[]>;
  findLogsByHabitId(userId: string, habitId: string): Promise<StoredHabitLog[]>;
  findLogByHabitAndDate(
    userId: string,
    habitId: string,
    logDate: string,
  ): Promise<StoredHabitLog | null>;
  upsertHabitLog(input: UpsertHabitLogRecordInput): Promise<StoredHabitLog>;
  findStreakFreezesByHabitIds(userId: string, habitIds: string[]): Promise<StoredStreakFreeze[]>;
  findStreakFreezesByHabitId(userId: string, habitId: string): Promise<StoredStreakFreeze[]>;
  countStreakFreezesForUserInMonth(userId: string, monthKey: string): Promise<number>;
  createStreakFreeze(input: CreateStreakFreezeRecordInput): Promise<StoredStreakFreeze>;
  upsertStreakFreezeIgnoreConflict?(
    input: CreateStreakFreezeRecordInput,
  ): Promise<StoredStreakFreeze | null>;
  createStreakFreezeAtomic?(
    input: CreateStreakFreezeRecordInput & { monthlyLimit: number },
  ): Promise<
    | { created: StoredStreakFreeze; usedThisMonth: number }
    | { quotaExceeded: true; usedThisMonth: number }
  >;
  runInTransaction?<T>(fn: (txRepo: HabitRepository) => Promise<T>): Promise<T>;
}

function mapHabitRow(row: typeof habits.$inferSelect): StoredHabit {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    description: row.description,
    type: row.type as HabitType,
    targetValue: Number(row.targetValue),
    unit: row.unit,
    stepValue: Number(row.stepValue),
    scheduleDays: [...row.scheduleDays],
    frequencyType: (row.frequencyType as HabitFrequencyType) ?? 'specific_days',
    weeklyTarget: row.weeklyTarget ?? null,
    goalDirection: (row.goalDirection as HabitGoalDirection) ?? 'at_least',
    category: (row.category as HabitCategory) ?? 'general',
    timeOfDay: (row.timeOfDay as HabitTimeOfDay) ?? 'anytime',
    reminderTime: row.reminderTime ?? null,
    colorToken: row.colorToken as HabitColorToken,
    iconName: row.iconName as HabitIconName,
    sortOrder: row.sortOrder,
    isArchived: row.isArchived,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapHabitLogRow(row: typeof habitLogs.$inferSelect): StoredHabitLog {
  return {
    id: row.id,
    habitId: row.habitId,
    userId: row.userId,
    logDate: row.logDate,
    value: Number(row.value),
    targetSnapshot: Number(row.targetSnapshot),
    completed: row.completed,
    note: row.note ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapStreakFreezeRow(row: typeof habitStreakFreezes.$inferSelect): StoredStreakFreeze {
  return {
    id: row.id,
    habitId: row.habitId,
    userId: row.userId,
    freezeDate: row.freezeDate,
    monthKey: row.monthKey,
    createdAt: row.createdAt,
  };
}

export function createDrizzleHabitRepository(dbOverride?: DbExecutor): HabitRepository {
  const resolveDb = () => dbOverride ?? getDb();

  return {
    async listHabitsByUser(userId, archived) {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(habits)
        .where(and(eq(habits.userId, userId), eq(habits.isArchived, archived)))
        .orderBy(asc(habits.sortOrder), asc(habits.createdAt));

      return rows.map(mapHabitRow);
    },

    async findHabitByIdForUser(userId, habitId) {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(habits)
        .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
        .limit(1);

      return rows[0] ? mapHabitRow(rows[0]) : null;
    },

    async createHabit(input) {
      const db = resolveDb();
      const [created] = await db
        .insert(habits)
        .values({
          userId: input.userId,
          name: input.name,
          description: input.description,
          type: input.type,
          targetValue: String(input.targetValue),
          unit: input.unit,
          stepValue: String(input.stepValue),
          scheduleDays: input.scheduleDays,
          frequencyType: input.frequencyType ?? 'specific_days',
          weeklyTarget: input.weeklyTarget ?? null,
          goalDirection: input.goalDirection ?? 'at_least',
          category: input.category ?? 'general',
          timeOfDay: input.timeOfDay,
          reminderTime: input.reminderTime ?? null,
          colorToken: input.colorToken,
          iconName: input.iconName,
          sortOrder: input.sortOrder ?? 0,
          isArchived: input.isArchived ?? false,
          archivedAt: input.archivedAt ?? null,
        })
        .returning();

      return mapHabitRow(created!);
    },

    async updateHabit(userId, habitId, input) {
      const db = resolveDb();
      const values: Partial<typeof habits.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (input.name !== undefined) values.name = input.name;
      if (input.description !== undefined) values.description = input.description;
      if (input.targetValue !== undefined) values.targetValue = String(input.targetValue);
      if (input.unit !== undefined) values.unit = input.unit;
      if (input.stepValue !== undefined) values.stepValue = String(input.stepValue);
      if (input.scheduleDays !== undefined) values.scheduleDays = input.scheduleDays;
      if (input.frequencyType !== undefined) values.frequencyType = input.frequencyType;
      if (input.weeklyTarget !== undefined) values.weeklyTarget = input.weeklyTarget;
      if (input.goalDirection !== undefined) values.goalDirection = input.goalDirection;
      if (input.category !== undefined) values.category = input.category;
      if (input.timeOfDay !== undefined) values.timeOfDay = input.timeOfDay;
      if (input.reminderTime !== undefined) values.reminderTime = input.reminderTime;
      if (input.colorToken !== undefined) values.colorToken = input.colorToken;
      if (input.iconName !== undefined) values.iconName = input.iconName;
      if (input.sortOrder !== undefined) values.sortOrder = input.sortOrder;

      const [updated] = await db
        .update(habits)
        .set(values)
        .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
        .returning();

      return updated ? mapHabitRow(updated) : null;
    },

    async setHabitArchived(userId, habitId, archived) {
      const db = resolveDb();
      const [updated] = await db
        .update(habits)
        .set({
          isArchived: archived,
          archivedAt: archived ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
        .returning();

      return updated ? mapHabitRow(updated) : null;
    },

    async deleteHabit(userId, habitId) {
      const db = resolveDb();
      const deleted = await db
        .delete(habits)
        .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
        .returning({ id: habits.id });

      return deleted.length > 0;
    },

    async reorderHabits(userId, habitIds) {
      if (habitIds.length === 0) return;
      const db = resolveDb();
      const now = new Date();
      await db.transaction(async (tx) => {
        for (let idx = 0; idx < habitIds.length; idx += 1) {
          const habitId = habitIds[idx]!;
          await tx
            .update(habits)
            .set({ sortOrder: idx, updatedAt: now })
            .where(and(eq(habits.id, habitId), eq(habits.userId, userId)));
        }
      });
    },

    async findLogsByHabitIds(userId, habitIds) {
      if (habitIds.length === 0) return [];
      const db = resolveDb();
      const rows = await db
        .select()
        .from(habitLogs)
        .where(and(eq(habitLogs.userId, userId), inArray(habitLogs.habitId, habitIds)));

      return rows.map(mapHabitLogRow);
    },

    async findLogsByHabitId(userId, habitId) {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(habitLogs)
        .where(and(eq(habitLogs.userId, userId), eq(habitLogs.habitId, habitId)));

      return rows.map(mapHabitLogRow);
    },

    async findLogByHabitAndDate(userId, habitId, logDate) {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(habitLogs)
        .where(
          and(
            eq(habitLogs.userId, userId),
            eq(habitLogs.habitId, habitId),
            eq(habitLogs.logDate, logDate),
          ),
        )
        .limit(1);

      return rows[0] ? mapHabitLogRow(rows[0]) : null;
    },

    async upsertHabitLog(input) {
      const db = resolveDb();
      const now = new Date();
      const updateSet: Partial<typeof habitLogs.$inferInsert> = {
        value: String(input.value),
        targetSnapshot: String(input.targetSnapshot),
        completed: input.completed,
        updatedAt: now,
      };
      if (input.note !== undefined) {
        updateSet.note = input.note;
      }

      const [row] = await db
        .insert(habitLogs)
        .values({
          habitId: input.habitId,
          userId: input.userId,
          logDate: input.logDate,
          value: String(input.value),
          targetSnapshot: String(input.targetSnapshot),
          completed: input.completed,
          note: input.note ?? null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [habitLogs.habitId, habitLogs.logDate],
          set: updateSet,
        })
        .returning();

      return mapHabitLogRow(row!);
    },

    async findStreakFreezesByHabitIds(userId, habitIds) {
      if (habitIds.length === 0) return [];
      const db = resolveDb();
      const rows = await db
        .select()
        .from(habitStreakFreezes)
        .where(
          and(eq(habitStreakFreezes.userId, userId), inArray(habitStreakFreezes.habitId, habitIds)),
        )
        .orderBy(desc(habitStreakFreezes.freezeDate));

      return rows.map(mapStreakFreezeRow);
    },

    async findStreakFreezesByHabitId(userId, habitId) {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(habitStreakFreezes)
        .where(and(eq(habitStreakFreezes.userId, userId), eq(habitStreakFreezes.habitId, habitId)))
        .orderBy(desc(habitStreakFreezes.freezeDate));

      return rows.map(mapStreakFreezeRow);
    },

    async countStreakFreezesForUserInMonth(userId, monthKey) {
      const db = resolveDb();
      const [result] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(habitStreakFreezes)
        .where(
          and(eq(habitStreakFreezes.userId, userId), eq(habitStreakFreezes.monthKey, monthKey)),
        );

      return Number(result?.count ?? 0);
    },

    async createStreakFreeze(input) {
      const db = resolveDb();
      const [row] = await db
        .insert(habitStreakFreezes)
        .values({
          habitId: input.habitId,
          userId: input.userId,
          freezeDate: input.freezeDate,
          monthKey: input.monthKey,
        })
        .returning();

      return mapStreakFreezeRow(row!);
    },

    async upsertStreakFreezeIgnoreConflict(input) {
      const db = resolveDb();
      const [row] = await db
        .insert(habitStreakFreezes)
        .values({
          habitId: input.habitId,
          userId: input.userId,
          freezeDate: input.freezeDate,
          monthKey: input.monthKey,
        })
        .onConflictDoNothing({
          target: [habitStreakFreezes.habitId, habitStreakFreezes.freezeDate],
        })
        .returning();

      return row ? mapStreakFreezeRow(row) : null;
    },

    async createStreakFreezeAtomic(input) {
      const db = resolveDb();
      return db.transaction(async (tx) => {
        const lockKey = `${input.userId}:${input.monthKey}`;
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`);

        const [countRow] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(habitStreakFreezes)
          .where(
            and(
              eq(habitStreakFreezes.userId, input.userId),
              eq(habitStreakFreezes.monthKey, input.monthKey),
            ),
          );

        const usedThisMonth = Number(countRow?.count ?? 0);
        if (usedThisMonth >= input.monthlyLimit) {
          return { quotaExceeded: true as const, usedThisMonth };
        }

        const [row] = await tx
          .insert(habitStreakFreezes)
          .values({
            habitId: input.habitId,
            userId: input.userId,
            freezeDate: input.freezeDate,
            monthKey: input.monthKey,
          })
          .returning();

        return {
          created: mapStreakFreezeRow(row!),
          usedThisMonth: usedThisMonth + 1,
        };
      });
    },

    async runInTransaction<T>(fn: (txRepo: HabitRepository) => Promise<T>): Promise<T> {
      const db = resolveDb();
      return db.transaction(async (tx) =>
        fn(createDrizzleHabitRepository(tx as unknown as DbExecutor)),
      );
    },
  };
}
