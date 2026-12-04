import { and, eq, ne } from 'drizzle-orm';
import type { AuthUser, ThemePreference } from '@oruva/shared';
import { getDb } from '../db/client.js';
import { sessions, users } from '../db/schema.js';

export type StoredUser = {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  timezone: string;
  themePreference: ThemePreference;
  createdAt: Date;
  updatedAt: Date;
};

export type StoredSession = {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  expiresAt: Date;
  createdAt: Date;
};

export interface AuthRepository {
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  createUser(input: {
    email: string;
    passwordHash: string;
    displayName: string;
    timezone: string;
  }): Promise<StoredUser>;
  updateUserProfile(
    userId: string,
    input: {
      displayName?: string;
      timezone?: string;
      themePreference?: ThemePreference;
    },
  ): Promise<StoredUser | null>;
  updateUserPassword(userId: string, passwordHash: string): Promise<void>;

  createSession(input: {
    userId: string;
    tokenHash: string;
    userAgent: string | null;
    expiresAt: Date;
  }): Promise<StoredSession>;
  findSessionWithUserByTokenHash(
    tokenHash: string,
  ): Promise<{ session: StoredSession; user: StoredUser } | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  deleteOtherSessionsForUser(userId: string, keepSessionId: string): Promise<void>;
}

function normalizeTheme(value: string): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value;
  }
  return 'system';
}

export function toAuthUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    timezone: user.timezone,
    themePreference: user.themePreference,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function createDrizzleAuthRepository(): AuthRepository {
  return {
    async findUserByEmail(email) {
      const db = getDb();
      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      const row = rows[0];
      if (!row) return null;
      return { ...row, themePreference: normalizeTheme(row.themePreference) };
    },

    async findUserById(id) {
      const db = getDb();
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      const row = rows[0];
      if (!row) return null;
      return { ...row, themePreference: normalizeTheme(row.themePreference) };
    },

    async createUser(input) {
      const db = getDb();
      const rows = await db
        .insert(users)
        .values({
          email: input.email,
          passwordHash: input.passwordHash,
          displayName: input.displayName,
          timezone: input.timezone,
        })
        .returning();
      const row = rows[0];
      if (!row) {
        throw new Error('Không thể tạo tài khoản mới');
      }
      return { ...row, themePreference: normalizeTheme(row.themePreference) };
    },

    async updateUserProfile(userId, input) {
      const db = getDb();
      const updates: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (input.displayName !== undefined) updates.displayName = input.displayName;
      if (input.timezone !== undefined) updates.timezone = input.timezone;
      if (input.themePreference !== undefined) updates.themePreference = input.themePreference;

      const rows = await db
        .update(users)
        .set(updates)
        .where(eq(users.id, userId))
        .returning();
      const row = rows[0];
      if (!row) return null;
      return { ...row, themePreference: normalizeTheme(row.themePreference) };
    },

    async updateUserPassword(userId, passwordHash) {
      const db = getDb();
      await db
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, userId));
    },

    async createSession(input) {
      const db = getDb();
      const rows = await db
        .insert(sessions)
        .values({
          userId: input.userId,
          tokenHash: input.tokenHash,
          userAgent: input.userAgent,
          expiresAt: input.expiresAt,
        })
        .returning();
      const row = rows[0];
      if (!row) {
        throw new Error('Không thể tạo phiên đăng nhập');
      }
      return row;
    },

    async findSessionWithUserByTokenHash(tokenHash) {
      const db = getDb();
      const rows = await db
        .select({ session: sessions, user: users })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(eq(sessions.tokenHash, tokenHash))
        .limit(1);

      const row = rows[0];
      if (!row) return null;
      return {
        session: row.session,
        user: {
          ...row.user,
          themePreference: normalizeTheme(row.user.themePreference),
        },
      };
    },

    async deleteSessionByTokenHash(tokenHash) {
      const db = getDb();
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
    },

    async deleteOtherSessionsForUser(userId, keepSessionId) {
      const db = getDb();
      await db
        .delete(sessions)
        .where(and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId)));
    },
  };
}
