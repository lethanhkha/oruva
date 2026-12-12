import { Hono } from 'hono';
import {
  activateStreakFreezeSchema,
  archiveHabitSchema,
  createHabitSchema,
  reorderHabitsSchema,
  updateHabitSchema,
  upsertHabitLogSchema,
} from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import { createAuthMiddleware, type AuthVariables } from '../middleware/authMiddleware.js';
import type { AuthService } from '../services/authService.js';
import { createHabitService, type HabitService } from '../services/habitService.js';

export type HabitRouteDeps = {
  authService: AuthService;
  cookieName: string;
  habitService?: HabitService;
};

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'Dữ liệu gửi lên không đúng định dạng JSON');
  }
}

export function createHabitRoutes(deps: HabitRouteDeps) {
  const habitService = deps.habitService ?? createHabitService();
  const requireAuth = createAuthMiddleware(deps.authService, deps.cookieName);

  const router = new Hono<{ Variables: AuthVariables }>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const user = c.get('user');
    const archivedParam = c.req.query('archived');
    const archived = archivedParam === 'true';

    const habits = await habitService.listHabits(user.id, user.timezone, archived);
    return c.json({ habits }, 200);
  });

  router.post('/', async (c) => {
    const user = c.get('user');
    const body = await readJsonBody(c.req.raw);
    const parsed = createHabitSchema.parse(body);

    const habit = await habitService.createHabit(user.id, parsed);
    return c.json({ habit }, 201);
  });

  router.patch('/reorder', async (c) => {
    const user = c.get('user');
    const body = await readJsonBody(c.req.raw);
    const parsed = reorderHabitsSchema.parse(body);

    await habitService.reorderHabits(user.id, parsed.habitIds);
    return c.json({ ok: true }, 200);
  });

  router.patch('/:id', async (c) => {
    const user = c.get('user');
    const habitId = c.req.param('id');
    const body = await readJsonBody(c.req.raw);
    const parsed = updateHabitSchema.parse(body);

    const habit = await habitService.updateHabit(user.id, user.timezone, habitId, parsed);
    return c.json({ habit }, 200);
  });

  router.post('/:id/archive', async (c) => {
    const user = c.get('user');
    const habitId = c.req.param('id');
    const body = await readJsonBody(c.req.raw);
    const parsed = archiveHabitSchema.parse(body);

    const habit = await habitService.setHabitArchived(
      user.id,
      user.timezone,
      habitId,
      parsed.archived,
    );
    return c.json({ habit }, 200);
  });

  router.delete('/:id', async (c) => {
    const user = c.get('user');
    const habitId = c.req.param('id');

    await habitService.deleteHabit(user.id, habitId);
    return c.json({ ok: true }, 200);
  });

  router.put('/:id/logs/:date', async (c) => {
    const user = c.get('user');
    const habitId = c.req.param('id');
    const logDate = c.req.param('date');
    const body = await readJsonBody(c.req.raw);
    const parsed = upsertHabitLogSchema.parse(body);

    const result = await habitService.upsertHabitLog(
      user.id,
      user.timezone,
      habitId,
      logDate,
      parsed,
    );
    return c.json(result, 200);
  });

  router.post('/:id/streak-freeze', async (c) => {
    const user = c.get('user');
    const habitId = c.req.param('id');

    const rawText = await c.req.text();
    let parsedDate: string | undefined;
    if (rawText.trim().length > 0) {
      let body: unknown;
      try {
        body = JSON.parse(rawText);
      } catch {
        throw new AppError(400, 'INVALID_JSON', 'Dữ liệu gửi lên không đúng định dạng JSON');
      }
      const parsed = activateStreakFreezeSchema.parse(body);
      parsedDate = parsed.date;
    }

    const result = await habitService.activateStreakFreeze(
      user.id,
      user.timezone,
      habitId,
      parsedDate,
    );
    return c.json(result, 201);
  });

  return router;
}
