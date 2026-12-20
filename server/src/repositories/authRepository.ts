import { and, desc, eq, gt, isNull, lte, ne } from 'drizzle-orm';
import {
  AVATAR_COLOR_TOKENS,
  type AuthUser,
  type AvatarColorToken,
  type ThemePreference,
} from '@oruva/shared';
import { getDb } from '../db/client.js';
import { authTokens, oauthAccounts, sessions, users } from '../db/schema.js';

export type AuthTokenType = 'password_reset' | 'email_verify';

export type StoredUser = {
  id: string;
  email: string;
  passwordHash: string | null;
  displayName: string;
  timezone: string;
  themePreference: ThemePreference;
  avatarColor: AvatarColorToken;
  avatarEmoji: string | null;
  emailVerifiedAt?: Date | null;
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

export type StoredAuthToken = {
  id: string;
  userId: string;
  type: AuthTokenType;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
};

export interface AuthRepository {
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  createUser(input: {
    email: string;
    passwordHash: string | null;
    displayName: string;
    timezone: string;
    emailVerifiedAt?: Date | null;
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
  markEmailVerified?(userId: string, verifiedAt: Date): Promise<void>;
  deleteUser?(userId: string): Promise<boolean>;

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
  deleteAllSessionsForUser?(userId: string): Promise<void>;
  listActiveSessionsForUser(userId: string, now?: Date): Promise<StoredSession[]>;
  deleteSessionByIdForUser(userId: string, sessionId: string): Promise<boolean>;
  deleteExpiredSessions(now?: Date): Promise<number>;

  createAuthToken?(input: {
    userId: string;
    type: AuthTokenType;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthToken>;
  findValidAuthToken?(
    tokenHash: string,
    type: AuthTokenType,
    now?: Date,
  ): Promise<StoredAuthToken | null>;
  markAuthTokenUsed?(tokenId: string, usedAt: Date): Promise<void>;
  invalidateAuthTokensForUser?(userId: string, type: AuthTokenType): Promise<void>;
  deleteExpiredAuthTokens?(now?: Date): Promise<number>;

  findUserByOAuthAccount?(provider: string, providerAccountId: string): Promise<StoredUser | null>;
  linkOAuthAccount?(input: {
    userId: string;
    provider: string;
    providerAccountId: string;
  }): Promise<void>;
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
    emailVerified: Boolean(user.emailVerifiedAt),
    hasPassword: Boolean(user.passwordHash),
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
          emailVerifiedAt: input.emailVerifiedAt ?? null,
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

      const rows = await db.update(users).set(updates).where(eq(users.id, userId)).returning();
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

    async markEmailVerified(userId, verifiedAt) {
      const db = getDb();
      await db
        .update(users)
        .set({ emailVerifiedAt: verifiedAt, updatedAt: new Date() })
        .where(eq(users.id, userId));
    },

    async deleteUser(userId) {
      const db = getDb();
      const deleted = await db
        .delete(users)
        .where(eq(users.id, userId))
        .returning({ id: users.id });
      return deleted.length > 0;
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

    async deleteAllSessionsForUser(userId) {
      const db = getDb();
      await db.delete(sessions).where(eq(sessions.userId, userId));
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

    async createAuthToken(input) {
      const db = getDb();
      const [row] = await db
        .insert(authTokens)
        .values({
          userId: input.userId,
          type: input.type,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
        })
        .returning();
      return {
        ...row!,
        type: row!.type as AuthTokenType,
      };
    },

    async findValidAuthToken(tokenHash, type, now = new Date()) {
      const db = getDb();
      const rows = await db
        .select()
        .from(authTokens)
        .where(
          and(
            eq(authTokens.tokenHash, tokenHash),
            eq(authTokens.type, type),
            isNull(authTokens.usedAt),
            gt(authTokens.expiresAt, now),
          ),
        )
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      return {
        ...row,
        type: row.type as AuthTokenType,
      };
    },

    async markAuthTokenUsed(tokenId, usedAt) {
      const db = getDb();
      await db.update(authTokens).set({ usedAt }).where(eq(authTokens.id, tokenId));
    },

    async invalidateAuthTokensForUser(userId, type) {
      const db = getDb();
      await db
        .update(authTokens)
        .set({ usedAt: new Date() })
        .where(
          and(eq(authTokens.userId, userId), eq(authTokens.type, type), isNull(authTokens.usedAt)),
        );
    },

    async deleteExpiredAuthTokens(now = new Date()) {
      const db = getDb();
      const rows = await db
        .delete(authTokens)
        .where(lte(authTokens.expiresAt, now))
        .returning({ id: authTokens.id });
      return rows.length;
    },

    async findUserByOAuthAccount(provider, providerAccountId) {
      const db = getDb();
      const rows = await db
        .select({ user: users })
        .from(oauthAccounts)
        .innerJoin(users, eq(oauthAccounts.userId, users.id))
        .where(
          and(
            eq(oauthAccounts.provider, provider),
            eq(oauthAccounts.providerAccountId, providerAccountId),
          ),
        )
        .limit(1);
      return rows[0] ? toStoredUser(rows[0].user) : null;
    },

    async linkOAuthAccount(input) {
      const db = getDb();
      await db
        .insert(oauthAccounts)
        .values({
          userId: input.userId,
          provider: input.provider,
          providerAccountId: input.providerAccountId,
        })
        .onConflictDoNothing({
          target: [oauthAccounts.provider, oauthAccounts.providerAccountId],
        });
    },
  };
}
