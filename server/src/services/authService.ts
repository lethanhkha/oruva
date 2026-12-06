import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type {
  AuthUser,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import {
  createDrizzleAuthRepository,
  toAuthUser,
  type AuthRepository,
} from '../repositories/authRepository.js';

export type AuthServiceOptions = {
  repo?: AuthRepository;
  bcryptRounds?: number;
  sessionTtlDays?: number;
};

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function createAuthService(options: AuthServiceOptions = {}) {
  const repo = options.repo ?? createDrizzleAuthRepository();
  const bcryptRounds = options.bcryptRounds ?? 12;
  const sessionTtlDays = options.sessionTtlDays ?? 30;

  async function issueSession(userId: string, userAgent: string | null) {
    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + sessionTtlDays * 24 * 60 * 60 * 1000);

    const session = await repo.createSession({
      userId,
      tokenHash,
      userAgent: userAgent ? userAgent.slice(0, 255) : null,
      expiresAt,
    });

    return { rawToken, session };
  }

  return {
    sessionTtlSeconds: sessionTtlDays * 24 * 60 * 60,

    async register(
      input: RegisterInput,
      userAgent: string | null,
    ): Promise<{ user: AuthUser; rawToken: string }> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const existing = await repo.findUserByEmail(normalizedEmail);
      if (existing) {
        throw new AppError(409, 'EMAIL_EXISTS', 'Email này đã được sử dụng', {
          email: ['Email này đã được sử dụng'],
        });
      }

      const passwordHash = await bcrypt.hash(input.password, bcryptRounds);
      let createdUser;
      try {
        createdUser = await repo.createUser({
          email: normalizedEmail,
          passwordHash,
          displayName: input.displayName.trim(),
          timezone: input.timezone,
        });
      } catch (error) {
        const pgCode =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code)
            : '';
        if (pgCode === '23505') {
          throw new AppError(409, 'EMAIL_EXISTS', 'Email này đã được sử dụng', {
            email: ['Email này đã được sử dụng'],
          });
        }
        throw error;
      }

      const { rawToken } = await issueSession(createdUser.id, userAgent);
      return { user: toAuthUser(createdUser), rawToken };
    },

    async login(
      input: LoginInput,
      userAgent: string | null,
    ): Promise<{ user: AuthUser; rawToken: string }> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const user = await repo.findUserByEmail(normalizedEmail);
      if (!user) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác');
      }

      const matches = await bcrypt.compare(input.password, user.passwordHash);
      if (!matches) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác');
      }

      const { rawToken } = await issueSession(user.id, userAgent);
      return { user: toAuthUser(user), rawToken };
    },

    async authenticateSession(
      rawToken: string,
    ): Promise<{ user: AuthUser; sessionId: string } | null> {
      if (!rawToken || rawToken.length < 32) {
        return null;
      }

      const tokenHash = hashSessionToken(rawToken);
      const found = await repo.findSessionWithUserByTokenHash(tokenHash);
      if (!found) {
        return null;
      }

      if (found.session.expiresAt.getTime() <= Date.now()) {
        await repo.deleteSessionByTokenHash(tokenHash);
        return null;
      }

      return {
        user: toAuthUser(found.user),
        sessionId: found.session.id,
      };
    },

    async logout(rawToken: string): Promise<void> {
      if (!rawToken) return;
      const tokenHash = hashSessionToken(rawToken);
      await repo.deleteSessionByTokenHash(tokenHash);
    },

    async updateProfile(userId: string, input: UpdateProfileInput): Promise<AuthUser> {
      const updated = await repo.updateUserProfile(userId, {
        displayName: input.displayName?.trim(),
        timezone: input.timezone,
        themePreference: input.themePreference,
        avatarColor: input.avatarColor,
        avatarEmoji: input.avatarEmoji,
      });

      if (!updated) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản');
      }

      return toAuthUser(updated);
    },

    async changePassword(
      userId: string,
      currentSessionId: string,
      input: ChangePasswordInput,
    ): Promise<void> {
      const user = await repo.findUserById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản');
      }

      const matches = await bcrypt.compare(input.currentPassword, user.passwordHash);
      if (!matches) {
        throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không chính xác', {
          currentPassword: ['Mật khẩu hiện tại không chính xác'],
        });
      }

      const nextHash = await bcrypt.hash(input.newPassword, bcryptRounds);
      await repo.updateUserPassword(userId, nextHash);
      await repo.deleteOtherSessionsForUser(userId, currentSessionId);
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
