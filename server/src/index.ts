import { serve } from '@hono/node-server';
import { getEnv } from './config/env.js';
import { closePool } from './db/client.js';
import { createDrizzleAuthRepository } from './repositories/authRepository.js';
import { createApp } from './app.js';

const SESSION_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;

const env = getEnv();
const app = createApp();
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
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
