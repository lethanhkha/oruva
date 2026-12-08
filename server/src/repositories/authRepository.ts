import { and, desc, eq, gt, lte, ne } from 'drizzle-orm';
import {
  AVATAR_COLOR_TOKENS,
  type AuthUser,
  type AvatarColorToken,
  type ThemePreference,
} from '@oruva/shared';
import { getDb } from '../db/client.js';
import { sessions, users } from '../db/schema.js';

export type StoredUser = {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  timezone: string;
  themePreference: ThemePreference;
  avatarColor: AvatarColorToken;
  avatarEmoji: string | null;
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
      avatarColor?: AvatarColorToken;
      avatarEmoji?: string | null;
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
  listActiveSessionsForUser(userId: string, now?: Date): Promise<StoredSession[]>;
  deleteSessionByIdForUser(userId: string, sessionId: string): Promise<boolean>;
  deleteExpiredSessions(now?: Date): Promise<number>;
}

function normalizeTheme(value: string): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value;
  }
  return 'system';
}

function normalizeAvatarColor(value: string): AvatarColorToken {
  if ((AVATAR_COLOR_TOKENS as readonly string[]).includes(value)) {
    return value as AvatarColorToken;
  }
  return 'emerald';
}

function toStoredUser(row: typeof users.$inferSelect): StoredUser {
  return {
    ...row,
    themePreference: normalizeTheme(row.themePreference),
    avatarColor: normalizeAvatarColor(row.avatarColor),
    avatarEmoji: row.avatarEmoji ?? null,
  };
}

export function toAuthUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    timezone: user.timezone,
    themePreference: user.themePreference,
    avatarColor: user.avatarColor,
    avatarEmoji: user.avatarEmoji,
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
      return toStoredUser(row);
    },

    async findUserById(id) {
      const db = getDb();
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      const row = rows[0];
      if (!row) return null;
      return toStoredUser(row);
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
      return toStoredUser(row);
    },

    async updateUserProfile(userId, input) {
      const db = getDb();
      const updates: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (input.displayName !== undefined) updates.displayName = input.displayName;
      if (input.timezone !== undefined) updates.timezone = input.timezone;
      if (input.themePreference !== undefined) updates.themePreference = input.themePreference;
      if (input.avatarColor !== undefined) updates.avatarColor = input.avatarColor;
      if (input.avatarEmoji !== undefined) updates.avatarEmoji = input.avatarEmoji;

      const rows = await db
        .update(users)
        .set(updates)
        .where(eq(users.id, userId))
        .returning();
      const row = rows[0];
      if (!row) return null;
      return toStoredUser(row);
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
        user: toStoredUser(row.user),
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

    async listActiveSessionsForUser(userId, now = new Date()) {
      const db = getDb();
      return db
        .select()
        .from(sessions)
        .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)))
        .orderBy(desc(sessions.createdAt));
    },

    async deleteSessionByIdForUser(userId, sessionId) {
      const db = getDb();
      const rows = await db
        .delete(sessions)
        .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
        .returning({ id: sessions.id });
      return rows.length > 0;
    },

    async deleteExpiredSessions(now = new Date()) {
      const db = getDb();
      const rows = await db
        .delete(sessions)
        .where(lte(sessions.expiresAt, now))
        .returning({ id: sessions.id });
      return rows.length;
    },
  };
}
