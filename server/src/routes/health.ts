import { Hono } from 'hono';
import { checkDatabaseConnection } from '../db/client.js';

export type HealthDeps = {
  checkDb?: () => Promise<boolean>;
};

export function createHealthRoute(deps: HealthDeps = {}) {
  const healthRoute = new Hono();
  const checkDb = deps.checkDb ?? checkDatabaseConnection;

  healthRoute.get('/', async (c) => {
    const connected = await checkDb();
    if (!connected) {
      return c.json(
        {
          status: 'degraded',
          db: 'disconnected',
        },
        503,
      );
    }

    return c.json(
      {
        status: 'ok',
        db: 'connected',
      },
      200,
    );
  });

  return healthRoute;
}
