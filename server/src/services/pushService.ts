import { sendNotification, setVapidDetails } from 'web-push';
import {
  getDateStringInTimezone,
  getIsoWeekday,
  getTimeStringInTimezone,
  type PushStatusResponseDto,
  type PushTestResponseDto,
  type SubscribePushInput,
} from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import {
  createDrizzlePushRepository,
  type PushRepository,
  type StoredPushSubscription,
} from '../repositories/pushRepository.js';

export type PushNotificationPayload = {
  title: string;
  body: string;
  url: string;
  tag: string;
};

export type PushSender = (
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string,
) => Promise<void>;

export type PushServiceOptions = {
  repo?: PushRepository;
  vapidPublicKey?: string;
  vapidPrivateKey?: string;
  vapidSubject?: string;
  sender?: PushSender;
  now?: () => Date;
};

export type ProcessRemindersResult = {
  checked: number;
  sent: number;
  skippedCompleted: number;
  skippedAlreadySent: number;
  removedExpired: number;
};

function isExpiredSubscriptionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const statusCode = (error as { statusCode?: number }).statusCode;
  return statusCode === 404 || statusCode === 410;
}

export function createPushService(options: PushServiceOptions = {}) {
  const repo = options.repo ?? createDrizzlePushRepository();
  const vapidPublicKey = (options.vapidPublicKey ?? '').trim();
  const vapidPrivateKey = (options.vapidPrivateKey ?? '').trim();
  const vapidSubject = (options.vapidSubject ?? 'mailto:admin@oruva.app').trim();
  const getNow = options.now ?? (() => new Date());

  const configured = Boolean(vapidPublicKey && vapidPrivateKey);

  if (configured && !options.sender) {
    setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  }

  const sendPayload: PushSender =
    options.sender ??
    (async (sub, payload) => {
      await sendNotification(sub, payload, { TTL: 3600 });
    });

  // In-memory deduplication to prevent firing the same reminder twice within the same minute/day
  const sentReminderKeys = new Set<string>();

  const dispatchToSubscriptions = async (
    subscriptions: StoredPushSubscription[],
    payload: PushNotificationPayload,
  ): Promise<PushTestResponseDto> => {
    const serialized = JSON.stringify(payload);
    let sent = 0;
    let failed = 0;
    let removedExpired = 0;

    for (const sub of subscriptions) {
      try {
        await sendPayload(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          serialized,
        );
        sent += 1;
      } catch (error) {
        if (isExpiredSubscriptionError(error)) {
          await repo.deleteByEndpoint(sub.endpoint);
          removedExpired += 1;
        } else {
          failed += 1;
        }
      }
    }

    return { sent, failed, removedExpired };
  };

  return {
    isConfigured(): boolean {
      return configured;
    },

    async getStatus(userId: string): Promise<PushStatusResponseDto> {
      const subscriptions = await repo.listByUser(userId);
      return {
        configured,
        vapidPublicKey: configured ? vapidPublicKey : null,
        subscribedCount: subscriptions.length,
        endpoints: subscriptions.map((s) => s.endpoint),
      };
    },

    async subscribe(
      userId: string,
      input: SubscribePushInput,
      userAgent: string | null,
    ): Promise<PushStatusResponseDto> {
      if (!configured) {
        throw new AppError(
          503,
          'PUSH_NOT_CONFIGURED',
          'Máy chủ chưa cấu hình khóa VAPID cho Web Push Notification.',
        );
      }

      await repo.upsert({
        userId,
        endpoint: input.endpoint,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        userAgent,
      });

      return this.getStatus(userId);
    },

    async unsubscribe(userId: string, endpoint?: string): Promise<PushStatusResponseDto> {
      if (endpoint) {
        await repo.deleteByEndpointForUser(userId, endpoint);
      } else {
        await repo.deleteAllForUser(userId);
      }
      return this.getStatus(userId);
    },

    async sendTestNotification(userId: string): Promise<PushTestResponseDto> {
      if (!configured) {
        throw new AppError(
          503,
          'PUSH_NOT_CONFIGURED',
          'Máy chủ chưa cấu hình khóa VAPID cho Web Push Notification.',
        );
      }

      const subscriptions = await repo.listByUser(userId);
      if (subscriptions.length === 0) {
        throw new AppError(
          400,
          'NO_PUSH_SUBSCRIPTION',
          'Bạn chưa bật thông báo đẩy trên thiết bị nào.',
        );
      }

      return dispatchToSubscriptions(subscriptions, {
        title: 'Oruva — Kiểm tra thông báo',
        body: 'Thông báo đẩy đang hoạt động tốt! Oruva sẽ nhắc bạn đúng giờ mỗi ngày.',
        url: '/',
        tag: `oruva-test-${Date.now()}`,
      });
    },

    async processDueReminders(referenceNow?: Date): Promise<ProcessRemindersResult> {
      if (!configured) {
        return {
          checked: 0,
          sent: 0,
          skippedCompleted: 0,
          skippedAlreadySent: 0,
          removedExpired: 0,
        };
      }

      const now = referenceNow ?? getNow();
      const candidates = await repo.listActiveReminderCandidates();

      let sent = 0;
      let skippedCompleted = 0;
      let skippedAlreadySent = 0;
      let removedExpired = 0;

      // Pre-filter due candidates to batch-check completion status and avoid N+1 queries
      const dueCandidates: Array<{
        candidate: (typeof candidates)[number];
        todayDate: string;
        dedupeKey: string;
      }> = [];

      for (const candidate of candidates) {
        const todayDate = getDateStringInTimezone(now, candidate.userTimezone);
        const currentTime = getTimeStringInTimezone(now, candidate.userTimezone);
        const weekday = getIsoWeekday(todayDate);

        if (!candidate.scheduleDays.includes(weekday) || candidate.reminderTime !== currentTime) {
          continue;
        }

        const dedupeKey = `${candidate.habitId}:${todayDate}:${candidate.reminderTime}`;
        if (candidate.lastRemindedDate === todayDate || sentReminderKeys.has(dedupeKey)) {
          skippedAlreadySent += 1;
          continue;
        }

        dueCandidates.push({ candidate, todayDate, dedupeKey });
      }

      if (dueCandidates.length === 0) {
        return {
          checked: candidates.length,
          sent,
          skippedCompleted,
          skippedAlreadySent,
          removedExpired,
        };
      }

      const completedSet = repo.findCompletedHabitDates
        ? await repo.findCompletedHabitDates(
            Array.from(new Set(dueCandidates.map((d) => d.candidate.habitId))),
            Array.from(new Set(dueCandidates.map((d) => d.todayDate))),
          )
        : null;

      // Group due candidates by user to fetch subscriptions once per user
      const subscriptionsCache = new Map<string, StoredPushSubscription[]>();

      for (const { candidate, todayDate, dedupeKey } of dueCandidates) {
        const isCompleted = completedSet
          ? completedSet.has(`${candidate.habitId}:${todayDate}`)
          : await repo.isHabitCompletedOnDate(candidate.habitId, todayDate);
        if (isCompleted) {
          skippedCompleted += 1;
          continue;
        }

        let userSubs = subscriptionsCache.get(candidate.userId);
        if (!userSubs) {
          userSubs = await repo.listByUser(candidate.userId);
          subscriptionsCache.set(candidate.userId, userSubs);
        }

        if (userSubs.length === 0) {
          continue;
        }

        const result = await dispatchToSubscriptions(userSubs, {
          title: `Nhắc nhở: ${candidate.habitName}`,
          body: 'Đừng quên check-in trên Oruva để giữ vững chuỗi ngày của bạn nhé!',
          url: '/',
          tag: `oruva-reminder-${candidate.habitId}-${todayDate}`,
        });

        sent += result.sent;
        removedExpired += result.removedExpired;

        if (result.sent > 0) {
          if (sentReminderKeys.size > 5000) {
            sentReminderKeys.clear();
          }
          sentReminderKeys.add(dedupeKey);
          await repo.markHabitReminded?.(candidate.habitId, todayDate);
        }
      }

      return {
        checked: candidates.length,
        sent,
        skippedCompleted,
        skippedAlreadySent,
        removedExpired,
      };
    },
  };
}

export type PushService = ReturnType<typeof createPushService>;
