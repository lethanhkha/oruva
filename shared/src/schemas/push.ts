import { z } from 'zod';

export const pushSubscriptionKeysSchema = z.object({
  p256dh: z.string().min(1, 'Thiếu khóa p256dh').max(512, 'Khóa p256dh quá dài'),
  auth: z.string().min(1, 'Thiếu khóa auth').max(512, 'Khóa auth quá dài'),
});

export const subscribePushSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .url('Endpoint thông báo đẩy không hợp lệ')
    .max(2048, 'Endpoint quá dài'),
  keys: pushSubscriptionKeysSchema,
});
export type SubscribePushInput = z.infer<typeof subscribePushSchema>;

export const unsubscribePushSchema = z.object({
  endpoint: z.string().trim().min(1).max(2048).optional(),
});
export type UnsubscribePushInput = z.infer<typeof unsubscribePushSchema>;

export interface PushStatusResponseDto {
  configured: boolean;
  vapidPublicKey: string | null;
  subscribedCount: number;
  endpoints: string[];
}

export interface PushTestResponseDto {
  sent: number;
  failed: number;
  removedExpired: number;
}
