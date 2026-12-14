import { serve } from '@hono/node-server';
import { getEnv } from './config/env.js';
import { closePool } from './db/client.js';
import { createDrizzleAuthRepository } from './repositories/authRepository.js';
import { createPushService } from './services/pushService.js';
import { createApp } from './app.js';

const SESSION_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const PUSH_REMINDER_INTERVAL_MS = 60 * 1000;

const env = getEnv();
const pushService = createPushService({
  vapidPublicKey: env.VAPID_PUBLIC_KEY,
  vapidPrivateKey: env.VAPID_PRIVATE_KEY,
  vapidSubject: env.VAPID_SUBJECT,
});
const app = createApp({ pushService });
const authRepo = createDrizzleAuthRepository();

const cleanupExpired = async () => {
  try {
    const removed = await authRepo.deleteExpiredSessions();
    if (removed > 0) {
      console.log(`[oruva] Cleaned up ${removed} expired session(s)`);
    }
  } catch (error) {
    console.error('[oruva] Failed to clean up expired sessions:', error);
  }
};

const cleanupTimer = setInterval(() => {
  void cleanupExpired();
}, SESSION_CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

const runPushReminders = async () => {
  try {
    const result = await pushService.processDueReminders();
    if (result.sent > 0) {
      console.log(
        `[oruva] Sent ${result.sent} push reminder(s) (skipped completed: ${result.skippedCompleted})`,
      );
    }
  } catch (error) {
    console.error('[oruva] Failed to process push reminders:', error);
  }
};

const pushTimer = pushService.isConfigured()
  ? setInterval(() => {
      void runPushReminders();
    }, PUSH_REMINDER_INTERVAL_MS)
  : null;
pushTimer?.unref();

const server = serve(
  {
    fetch: app.fetch,
    port: env.PORT,
  },
  (info) => {
    console.log(`[oruva] Server listening on http://localhost:${info.port}`);
  },
);

async function shutdown(signal: string) {
  console.log(`[oruva] Received ${signal}, shutting down gracefully...`);
  clearInterval(cleanupTimer);
  if (pushTimer) clearInterval(pushTimer);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
