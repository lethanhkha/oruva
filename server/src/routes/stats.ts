import { Hono } from 'hono';
import {
  aiCoachQuerySchema,
  statsExportQuerySchema,
  statsHabitQuerySchema,
  statsImportPayloadSchema,
  statsOverviewQuerySchema,
} from '@oruva/shared';
import { AppError } from '../lib/errors.js';
import { createAuthMiddleware, type AuthVariables } from '../middleware/authMiddleware.js';
import { createRateLimitMiddleware } from '../middleware/rateLimit.js';
import type { AiCoachService } from '../services/aiCoachService.js';
import type { AuthService } from '../services/authService.js';
import type { StatsService } from '../services/statsService.js';

export type StatsRouteDeps = {
  authService: AuthService;
  cookieName: string;
  statsService: StatsService;
  aiCoachService?: AiCoachService;
};

export function createStatsRoutes(deps: StatsRouteDeps) {
  const router = new Hono<{ Variables: AuthVariables }>();
  const requireAuth = createAuthMiddleware(deps.authService, deps.cookieName);

  const aiRefreshRateLimit = createRateLimitMiddleware({
    maxRequests: 5,
    windowMs: 60 * 60 * 1000,
    keyPrefix: 'ai-refresh',
    keyGenerator: (c) => c.get('user')?.id ?? 'anon',
  });

  const importRateLimit = createRateLimitMiddleware({
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
    keyPrefix: 'stats-import',
    keyGenerator: (c) => c.get('user')?.id ?? 'anon',
  });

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

  router.get('/milestones', async (c) => {
    const user = c.get('user');
    const result = await deps.statsService.getMilestones(user.id, user.timezone);
    return c.json(result, 200);
  });

  router.get('/ai-coach', async (c) => {
    if (!deps.aiCoachService) {
      throw new AppError(503, 'AI_COACH_UNAVAILABLE', 'Trợ lý Oruva AI hiện chưa sẵn sàng');
    }
    const user = c.get('user');
    const query = aiCoachQuerySchema.parse({
      days: c.req.query('days'),
      refresh: c.req.query('refresh'),
    });
    const report = await deps.aiCoachService.getCoachReport(user.id, user.timezone, query);
    return c.json(report, 200);
  });

  router.post('/ai-coach/refresh', aiRefreshRateLimit, async (c) => {
    if (!deps.aiCoachService) {
      throw new AppError(503, 'AI_COACH_UNAVAILABLE', 'Trợ lý Oruva AI hiện chưa sẵn sàng');
    }
    const user = c.get('user');
    const query = aiCoachQuerySchema.parse({
      days: c.req.query('days'),
      refresh: true,
    });
    const report = await deps.aiCoachService.getCoachReport(user.id, user.timezone, query);
    return c.json(report, 200);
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

  router.get('/export', async (c) => {
    const user = c.get('user');
    const query = statsExportQuerySchema.parse({
      format: c.req.query('format'),
    });

    const result = await deps.statsService.exportData(user.id, user.timezone, query.format);
    c.header('Content-Type', result.contentType);
    c.header('Content-Disposition', `attachment; filename="${result.filename}"`);
    c.header('Cache-Control', 'no-store');
    return c.body(result.body, 200);
  });

  router.post('/import', importRateLimit, async (c) => {
    const user = c.get('user');
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      throw new AppError(400, 'INVALID_JSON', 'Nội dung tệp JSON không hợp lệ');
    }

    const payload = statsImportPayloadSchema.parse(rawBody);
    const result = await deps.statsService.importData(user.id, payload);
    return c.json(result, 200);
  });

  return router;
}
