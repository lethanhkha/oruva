import { z } from 'zod';
import { avatarColorSchema, themePreferenceSchema } from './common.js';

export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';

export const COMMON_TIMEZONES = [
  { value: 'Asia/Ho_Chi_Minh', label: 'Việt Nam (UTC+7 · Asia/Ho_Chi_Minh)' },
  { value: 'Asia/Bangkok', label: 'Thái Lan (UTC+7 · Asia/Bangkok)' },
  { value: 'Asia/Singapore', label: 'Singapore (UTC+8 · Asia/Singapore)' },
  { value: 'Asia/Tokyo', label: 'Nhật Bản (UTC+9 · Asia/Tokyo)' },
  { value: 'Asia/Seoul', label: 'Hàn Quốc (UTC+9 · Asia/Seoul)' },
  { value: 'Europe/London', label: 'London (UTC+0/+1 · Europe/London)' },
  { value: 'America/New_York', label: 'New York (UTC-5/-4 · America/New_York)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (UTC-8/-7 · America/Los_Angeles)' },
  { value: 'UTC', label: 'UTC (Giờ phối hợp quốc tế)' },
] as const;

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const emailFieldSchema = z
  .string({ required_error: 'Vui lòng nhập email' })
  .trim()
  .toLowerCase()
  .min(1, 'Vui lòng nhập email')
  .max(255, 'Email tối đa 255 ký tự')
  .email('Địa chỉ email không đúng định dạng');

export const displayNameFieldSchema = z
  .string({ required_error: 'Vui lòng nhập tên hiển thị' })
  .trim()
  .min(1, 'Tên hiển thị không được để trống')
  .max(80, 'Tên hiển thị tối đa 80 ký tự');

export const passwordFieldSchema = z
  .string({ required_error: 'Vui lòng nhập mật khẩu' })
  .min(8, 'Mật khẩu cần tối thiểu 8 ký tự')
  .max(128, 'Mật khẩu tối đa 128 ký tự');

export const timezoneFieldSchema = z
  .string()
  .trim()
  .min(1, 'Múi giờ không hợp lệ')
  .max(64, 'Múi giờ tối đa 64 ký tự')
  .refine(isValidIanaTimezone, 'Múi giờ không hợp lệ');

export const registerSchema = z.object({
  email: emailFieldSchema,
  password: passwordFieldSchema,
  displayName: displayNameFieldSchema,
  timezone: timezoneFieldSchema.optional().default(DEFAULT_TIMEZONE),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailFieldSchema,
  password: z
    .string({ required_error: 'Vui lòng nhập mật khẩu' })
    .min(1, 'Vui lòng nhập mật khẩu')
    .max(128, 'Mật khẩu tối đa 128 ký tự'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z
  .object({
    displayName: displayNameFieldSchema.optional(),
    timezone: timezoneFieldSchema.optional(),
    themePreference: themePreferenceSchema.optional(),
    avatarColor: avatarColorSchema.optional(),
    avatarEmoji: z.string().trim().max(16, 'Biểu tượng tối đa 16 ký tự').nullable().optional(),
  })
  .refine(
    (data) =>
      data.displayName !== undefined ||
      data.timezone !== undefined ||
      data.themePreference !== undefined ||
      data.avatarColor !== undefined ||
      data.avatarEmoji !== undefined,
    {
      message: 'Cần cung cấp ít nhất một trường để cập nhật',
    },
  );
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Vui lòng nhập mật khẩu hiện tại' })
      .min(1, 'Vui lòng nhập mật khẩu hiện tại')
      .max(128),
    newPassword: passwordFieldSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ['newPassword'],
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại',
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const authUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string(),
  timezone: z.string(),
  themePreference: themePreferenceSchema,
  avatarColor: avatarColorSchema,
  avatarEmoji: z.string().nullable(),
  emailVerified: z.boolean(),
  hasPassword: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const authSessionSchema = z.object({
  id: z.string().uuid(),
  userAgent: z.string().nullable(),
  isCurrent: z.boolean(),
  createdAt: z.string(),
  expiresAt: z.string(),
});
export type AuthSessionDto = z.infer<typeof authSessionSchema>;

export const forgotPasswordSchema = z.object({
  email: emailFieldSchema,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z
    .string({ required_error: 'Liên kết đặt lại mật khẩu không hợp lệ' })
    .trim()
    .min(32, 'Liên kết đặt lại mật khẩu không hợp lệ')
    .max(128, 'Liên kết đặt lại mật khẩu không hợp lệ'),
  newPassword: passwordFieldSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = z.object({
  token: z
    .string({ required_error: 'Liên kết xác thực email không hợp lệ' })
    .trim()
    .min(32, 'Liên kết xác thực email không hợp lệ')
    .max(128, 'Liên kết xác thực email không hợp lệ'),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().max(128).optional(),
  confirmationEmail: emailFieldSchema.optional(),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

export const authProvidersSchema = z.object({
  googleEnabled: z.boolean(),
  emailEnabled: z.boolean(),
});
export type AuthProvidersDto = z.infer<typeof authProvidersSchema>;
