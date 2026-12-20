import { and, eq, lt } from 'drizzle-orm';
import type { AiCoachReportDto, AiCoachSource } from '@oruva/shared';
import { getDb } from '../db/client.js';
import { aiCoachReports } from '../db/schema.js';

export type StoredAiCoachReport = {
  id: string;
  userId: string;
  reportDate: string;
  windowDays: number;
  source: AiCoachSource;
  payload: AiCoachReportDto;
  createdAt: Date;
  updatedAt: Date;
};

export interface AiCoachRepository {
  findReport(
    userId: string,
    reportDate: string,
    windowDays: number,
  ): Promise<StoredAiCoachReport | null>;
  upsertReport(input: {
    userId: string;
    reportDate: string;
    windowDays: number;
    source: AiCoachSource;
    payload: AiCoachReportDto;
  }): Promise<StoredAiCoachReport>;
  deleteReportsOlderThan?(cutoffDate: string): Promise<number>;
}

function mapRow(row: typeof aiCoachReports.$inferSelect): StoredAiCoachReport {
  return {
    id: row.id,
    userId: row.userId,
    reportDate: row.reportDate,
    windowDays: row.windowDays,
    source: (row.source as AiCoachSource) ?? 'fallback',
    payload: row.payload as AiCoachReportDto,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createDrizzleAiCoachRepository(): AiCoachRepository {
  return {
    async findReport(userId, reportDate, windowDays) {
      const db = getDb();
      const rows = await db
        .select()
        .from(aiCoachReports)
        .where(
          and(
            eq(aiCoachReports.userId, userId),
            eq(aiCoachReports.reportDate, reportDate),
            eq(aiCoachReports.windowDays, windowDays),
          ),
        )
        .limit(1);

      return rows[0] ? mapRow(rows[0]) : null;
    },

    async upsertReport(input) {
      const db = getDb();
      const now = new Date();
      const [row] = await db
        .insert(aiCoachReports)
        .values({
          userId: input.userId,
          reportDate: input.reportDate,
          windowDays: input.windowDays,
          source: input.source,
          payload: input.payload,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [aiCoachReports.userId, aiCoachReports.reportDate, aiCoachReports.windowDays],
          set: {
            source: input.source,
            payload: input.payload,
            updatedAt: now,
          },
        })
        .returning();

      return mapRow(row!);
    },

    async deleteReportsOlderThan(cutoffDate) {
      const db = getDb();
      const deleted = await db
        .delete(aiCoachReports)
        .where(lt(aiCoachReports.reportDate, cutoffDate))
        .returning({ id: aiCoachReports.id });

      return deleted.length;
    },
  };
}
