import { serve } from '@hono/node-server';
import { getEnv } from './config/env.js';
import { closePool } from './db/client.js';
import { createApp } from './app.js';

const env = getEnv();
const app = createApp();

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
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
