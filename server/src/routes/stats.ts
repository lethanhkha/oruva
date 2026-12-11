import { Hono } from 'hono';
import { statsHabitQuerySchema, statsOverviewQuerySchema } from '@oruva/shared';
import { createAuthMiddleware, type AuthVariables } from '../middleware/authMiddleware.js';
import type { AuthService } from '../services/authService.js';
import type { StatsService } from '../services/statsService.js';

export type StatsRouteDeps = {
  authService: AuthService;
  cookieName: string;
  statsService: StatsService;
};

export function createStatsRoutes(deps: StatsRouteDeps) {
  const router = new Hono<{ Variables: AuthVariables }>();
  const requireAuth = createAuthMiddleware(deps.authService, deps.cookieName);

  router.use('*', requireAuth);

  router.get('/overview', async (c) => {
    const user = c.get('user');
    const query = statsOverviewQuerySchema.parse({
      range: c.req.query('range'),
      months: c.req.query('months'),
      offset: c.req.query('offset'),
    });

    const result = await deps.statsService.getOverview(user.id, user.timezone, query);
    return c.json(result, 200);
  });

  router.get('/habits/:id', async (c) => {
    const user = c.get('user');
    const habitId = c.req.param('id');
    const query = statsHabitQuerySchema.parse({
      months: c.req.query('months'),
    });

    const result = await deps.statsService.getHabitStats(user.id, user.timezone, habitId, query);
    return c.json(result, 200);
  });

  return router;
}
