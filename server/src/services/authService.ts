import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type {
  AuthSessionDto,
  AuthUser,
  ChangePasswordInput,
  DeleteAccountInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import {
  createDrizzleAuthRepository,
  toAuthUser,
  type AuthRepository,
  type StoredUser,
} from '../repositories/authRepository.js';
import { createEmailService, type EmailService } from './emailService.js';

export type AuthServiceOptions = {
  repo?: AuthRepository;
  emailService?: EmailService;
  appUrl?: string;
  bcryptRounds?: number;
  sessionTtlDays?: number;
};

export type GoogleOAuthProfile = {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
};

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function createAuthService(options: AuthServiceOptions = {}) {
  const repo = options.repo ?? createDrizzleAuthRepository();
  const emailService = options.emailService ?? createEmailService();
  const appUrl = (options.appUrl ?? 'http://localhost:5173').replace(/\/+$/, '');
  const bcryptRounds = options.bcryptRounds ?? 12;
  const sessionTtlDays = options.sessionTtlDays ?? 30;

  async function issueEmailVerification(user: StoredUser): Promise<void> {
    if (!repo.createAuthToken) return;
    await repo.invalidateAuthTokensForUser?.(user.id, 'email_verify');
    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await repo.createAuthToken({
      userId: user.id,
      type: 'email_verify',
      tokenHash,
      expiresAt,
    });
    const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    await emailService.sendVerificationEmail(user.email, user.displayName, verifyUrl);
  }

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
      try {
        await issueEmailVerification(createdUser);
      } catch (err) {
        console.error('[oruva] Failed to send verification email:', err);
      }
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

      if (!user.passwordHash) {
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Tài khoản này đăng nhập bằng Google hoặc chưa đặt mật khẩu',
        );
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

      if (!user.passwordHash) {
        throw new AppError(
          400,
          'NO_PASSWORD_SET',
          'Tài khoản đăng nhập bằng Google chưa thiết lập mật khẩu',
        );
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

    async listSessions(userId: string, currentSessionId: string): Promise<AuthSessionDto[]> {
      const activeSessions = await repo.listActiveSessionsForUser(userId, new Date());
      const mapped: AuthSessionDto[] = activeSessions.map((session) => ({
        id: session.id,
        userAgent: session.userAgent,
        isCurrent: session.id === currentSessionId,
        createdAt: session.createdAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      }));

      // Đưa phiên hiện tại lên đầu danh sách, giữ thứ tự mới nhất trước cho các phiên còn lại
      return mapped.sort((a, b) => {
        if (a.isCurrent !== b.isCurrent) {
          return a.isCurrent ? -1 : 1;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
    },

    async revokeSession(
      userId: string,
      currentSessionId: string,
      targetSessionId: string,
    ): Promise<void> {
      if (targetSessionId === currentSessionId) {
        throw new AppError(
          400,
          'CANNOT_REVOKE_CURRENT_SESSION',
          'Không thể thu hồi phiên hiện tại, vui lòng dùng nút Đăng xuất',
        );
      }

      const deleted = await repo.deleteSessionByIdForUser(userId, targetSessionId);
      if (!deleted) {
        throw new AppError(404, 'SESSION_NOT_FOUND', 'Không tìm thấy phiên đăng nhập');
      }
    },

    async revokeOtherSessions(userId: string, currentSessionId: string): Promise<void> {
      await repo.deleteOtherSessionsForUser(userId, currentSessionId);
    },

    async cleanupExpiredSessions(): Promise<number> {
      return repo.deleteExpiredSessions(new Date());
    },

    async requestPasswordReset(email: string): Promise<void> {
      if (!repo.createAuthToken) return;
      const normalizedEmail = email.trim().toLowerCase();
      const user = await repo.findUserByEmail(normalizedEmail);
      if (!user) return;

      await repo.invalidateAuthTokensForUser?.(user.id, 'password_reset');
      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await repo.createAuthToken({
        userId: user.id,
        type: 'password_reset',
        tokenHash,
        expiresAt,
      });

      const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await emailService.sendPasswordResetEmail(user.email, user.displayName, resetUrl);
    },

    async resetPassword(input: ResetPasswordInput): Promise<void> {
      if (!repo.findValidAuthToken || !repo.markAuthTokenUsed) {
        throw new AppError(503, 'FEATURE_UNAVAILABLE', 'Tính năng đặt lại mật khẩu chưa sẵn sàng');
      }

      const tokenHash = hashSessionToken(input.token);
      const validToken = await repo.findValidAuthToken(tokenHash, 'password_reset', new Date());
      if (!validToken) {
        throw new AppError(
          400,
          'INVALID_OR_EXPIRED_TOKEN',
          'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
        );
      }

      const nextHash = await bcrypt.hash(input.newPassword, bcryptRounds);
      await repo.updateUserPassword(validToken.userId, nextHash);
      await repo.markAuthTokenUsed(validToken.id, new Date());
      if (repo.deleteAllSessionsForUser) {
        await repo.deleteAllSessionsForUser(validToken.userId);
      }
    },

    async verifyEmail(rawToken: string): Promise<void> {
      if (!repo.findValidAuthToken || !repo.markAuthTokenUsed || !repo.markEmailVerified) {
        throw new AppError(503, 'FEATURE_UNAVAILABLE', 'Tính năng xác thực email chưa sẵn sàng');
      }

      const tokenHash = hashSessionToken(rawToken);
      const validToken = await repo.findValidAuthToken(tokenHash, 'email_verify', new Date());
      if (!validToken) {
        throw new AppError(
          400,
          'INVALID_OR_EXPIRED_TOKEN',
          'Liên kết xác thực email không hợp lệ hoặc đã hết hạn',
        );
      }

      const now = new Date();
      await repo.markEmailVerified(validToken.userId, now);
      await repo.markAuthTokenUsed(validToken.id, now);
    },

    async resendVerificationEmail(userId: string): Promise<{ alreadyVerified: boolean }> {
      const user = await repo.findUserById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản');
      }
      if (user.emailVerifiedAt) {
        return { alreadyVerified: true };
      }
      await issueEmailVerification(user);
      return { alreadyVerified: false };
    },

    async deleteAccount(userId: string, input: DeleteAccountInput): Promise<void> {
      if (!repo.deleteUser) {
        throw new AppError(503, 'FEATURE_UNAVAILABLE', 'Tính năng xóa tài khoản chưa sẵn sàng');
      }

      const user = await repo.findUserById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản');
      }

      if (user.passwordHash) {
        if (!input.password) {
          throw new AppError(
            400,
            'INVALID_CURRENT_PASSWORD',
            'Vui lòng nhập mật khẩu để xác nhận',
            {
              password: ['Vui lòng nhập mật khẩu để xác nhận'],
            },
          );
        }
        const matches = await bcrypt.compare(input.password, user.passwordHash);
        if (!matches) {
          throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu không chính xác', {
            password: ['Mật khẩu không chính xác'],
          });
        }
      } else {
        const normalizedConfirm = input.confirmationEmail?.trim().toLowerCase();
        if (!normalizedConfirm || normalizedConfirm !== user.email) {
          throw new AppError(
            400,
            'INVALID_CONFIRMATION',
            'Email xác nhận không khớp với tài khoản hiện tại',
            {
              confirmationEmail: ['Email xác nhận không khớp với tài khoản hiện tại'],
            },
          );
        }
      }

      await repo.deleteUser(userId);
    },

    async authenticateWithGoogle(
      profile: GoogleOAuthProfile,
      userAgent: string | null,
    ): Promise<{ user: AuthUser; rawToken: string }> {
      const normalizedEmail = profile.email.trim().toLowerCase();
      let user: StoredUser | null =
        (await repo.findUserByOAuthAccount?.('google', profile.sub)) ?? null;

      if (!user) {
        const existingByEmail = await repo.findUserByEmail(normalizedEmail);
        if (existingByEmail) {
          if (!profile.emailVerified) {
            throw new AppError(
              403,
              'OAUTH_EMAIL_UNVERIFIED',
              'Tài khoản Google chưa xác thực email để liên kết tự động',
            );
          }
          user = existingByEmail;
          if (!user.emailVerifiedAt) {
            await repo.markEmailVerified?.(user.id, new Date());
            user = (await repo.findUserById(user.id)) ?? user;
          }
          await repo.linkOAuthAccount?.({
            userId: user.id,
            provider: 'google',
            providerAccountId: profile.sub,
          });
        } else {
          const fallbackName = normalizedEmail.split('@')[0] || 'Người dùng Oruva';
          const displayName = profile.name.trim().slice(0, 80) || fallbackName;
          user = await repo.createUser({
            email: normalizedEmail,
            passwordHash: null,
            displayName,
            timezone: 'Asia/Ho_Chi_Minh',
            emailVerifiedAt: profile.emailVerified ? new Date() : null,
          });
          await repo.linkOAuthAccount?.({
            userId: user.id,
            provider: 'google',
            providerAccountId: profile.sub,
          });
        }
      }

      const { rawToken } = await issueSession(user.id, userAgent);
      return { user: toAuthUser(user), rawToken };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
