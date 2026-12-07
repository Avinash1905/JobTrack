import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { NotificationService } from './notification.service.js';
import {
  NotificationPreferenceInputSchema,
  ReminderRuleInputSchema,
} from './notification.types.js';

export function createNotificationsRouter(
  deps: {
    notificationService: NotificationService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/notifications',
      summary: 'List notifications inbox and unread badge count',
      tags: ['Notifications'],
      requiresAuth: true,
      responses: { '200': { description: 'Inbox notifications' } },
    },
    {
      method: 'post',
      path: '/api/v1/notifications/reminders',
      summary: 'Create automated deadline/interview reminder rule',
      tags: ['Notifications'],
      requiresAuth: true,
      responses: { '201': { description: 'Reminder rule created' } },
    },
  ]);

  router.get('/', (req, res) => {
    const principal = requirePrincipal(req);
    const unreadOnly = req.query.unreadOnly === 'true';
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 25);
    const result = deps.notificationService.listInbox(principal, unreadOnly, page, pageSize);
    res.json({
      ...paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)),
      unreadCount: result.unreadCount,
    });
  });

  router.post('/read-all', (req, res) => {
    const principal = requirePrincipal(req);
    const count = deps.notificationService.markAllRead(principal);
    res.json(okEnvelope({ markedRead: count }, undefined, getRequestId(req, res)));
  });

  router.post('/:id/read', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const updated = deps.notificationService.markRead(principal, String(req.params.id));
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/snooze',
    validateRequest({ body: z.object({ hours: z.coerce.number().int().min(1).max(168).default(24) }) }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<{ hours: number }>(req);
        const updated = deps.notificationService.snoozeNotification(
          principal,
          String(req.params.id),
          body.hours
        );
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/reminders', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.notificationService.listReminderRules(principal), undefined, getRequestId(req, res)));
  });

  router.post('/reminders', validateRequest({ body: ReminderRuleInputSchema }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof ReminderRuleInputSchema>>(req);
    const created = deps.notificationService.createReminderRule(principal, body);
    res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
  });

  router.post('/reminders/evaluate', (req, res) => {
    const result = deps.notificationService.evaluateDueReminders();
    res.json(okEnvelope(result, undefined, getRequestId(req, res)));
  });

  router.get('/preferences', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(deps.notificationService.getPreferences(principal), undefined, getRequestId(req, res)));
  });

  router.put(
    '/preferences',
    validateRequest({ body: NotificationPreferenceInputSchema }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { body } = getValidated<z.infer<typeof NotificationPreferenceInputSchema>>(req);
      const updated = deps.notificationService.updatePreferences(principal, {
        emailEnabled: body.emailEnabled,
        inAppEnabled: body.inAppEnabled,
        digestFrequency: body.digestFrequency,
        quietHoursStart: body.quietHoursStart ?? null,
        quietHoursEnd: body.quietHoursEnd ?? null,
        mutedTypes: body.mutedTypes,
      });
      res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
    }
  );

  return router;
}
