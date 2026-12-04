import { Hono } from 'hono';
import { createAuthMiddleware, type AuthVariables } from '../middleware/authMiddleware.js';
import type { AuthService } from '../services/authService.js';
import { createHabitService, type HabitService } from '../services/habitService.js';

export type TodayRouteDeps = {
  authService: AuthService;
  cookieName: string;
  habitService?: HabitService;
};

export function createTodayRoutes(deps: TodayRouteDeps) {
  const habitService = deps.habitService ?? createHabitService();
  const requireAuth = createAuthMiddleware(deps.authService, deps.cookieName);

  const router = new Hono<{ Variables: AuthVariables }>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const user = c.get('user');
    const dateParam = c.req.query('date');

    const result = await habitService.getToday(user.id, user.timezone, dateParam || undefined);
    return c.json(result, 200);
  });

  return router;
}
