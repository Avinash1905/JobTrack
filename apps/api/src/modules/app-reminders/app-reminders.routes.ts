import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { AppRemindersService } from './app-reminders.service.js';
import {
  ApplyPlaybookInputSchema,
  CreateReminderInputSchema,
  CreateReminderRuleInputSchema,
  ListRemindersQuerySchema,
  SnoozeReminderInputSchema,
  UpdateReminderRuleInputSchema,
  UpsertQuietWindowsInputSchema,
} from './app-reminders.types.js';

export function createAppRemindersRouter(
  deps: {
    db: DatabaseConnection;
    service?: AppRemindersService;
    authenticate?: RequestHandler;
  },
  registry?: OpenApiRegistry
): Router {
  const router = Router();
  const service = deps.service ?? new AppRemindersService(deps.db);
  if (deps.authenticate) {
    router.use(deps.authenticate);
  }

  registry?.registerMany([
    {
      method: 'get',
      path: '/api/v1/app-reminders',
      summary: 'List application reminders sorted by urgency score and due timestamp',
      tags: ['Application Reminders'],
      requiresAuth: true,
      responses: { '200': { description: 'Paginated reminders' } },
    },
    {
      method: 'post',
      path: '/api/v1/app-reminders',
      summary: 'Create an application reminder with quiet-hours delivery scheduling',
      tags: ['Application Reminders'],
      requiresAuth: true,
      responses: { '201': { description: 'Reminder created' } },
    },
    {
      method: 'post',
      path: '/api/v1/app-reminders/:id/snooze',
      summary: 'Snooze reminder by specified hours and recalculate urgency',
      tags: ['Application Reminders'],
      requiresAuth: true,
      responses: { '200': { description: 'Reminder snoozed' } },
    },
    {
      method: 'post',
      path: '/api/v1/app-reminders/:id/complete',
      summary: 'Complete reminder and spawn next recurrence if configured',
      tags: ['Application Reminders'],
      requiresAuth: true,
      responses: { '200': { description: 'Reminder completed' } },
    },
    {
      method: 'post',
      path: '/api/v1/app-reminders/playbooks/apply',
      summary: 'Apply a multi-step follow-up cadence playbook to an application',
      tags: ['Application Reminders'],
      requiresAuth: true,
      responses: { '201': { description: 'Playbook steps scheduled' } },
    },
    {
      method: 'post',
      path: '/api/v1/app-reminders/evaluate',
      summary: 'Evaluate enabled reminder rules against active applications',
      tags: ['Application Reminders'],
      requiresAuth: true,
      responses: { '200': { description: 'Evaluation summary' } },
    },
    {
      method: 'get',
      path: '/api/v1/app-reminders/calendar.ics',
      summary: 'Export active application reminders as RFC-5545 iCalendar feed',
      tags: ['Application Reminders'],
      requiresAuth: true,
      responses: { '200': { description: 'ICS calendar file' } },
    },
  ]);

  router.get(
    '/',
    validateRequest({ query: ListRemindersQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, z.infer<typeof ListRemindersQuerySchema>>(req);
        const result = service.listReminders(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/',
    validateRequest({ body: CreateReminderInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateReminderInputSchema>>(req);
        const created = service.createReminder(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/snooze',
    validateRequest({ body: SnoozeReminderInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof SnoozeReminderInputSchema>>(req);
        const snoozed = service.snoozeReminder(principal, String(req.params.id ?? ''), body);
        res.json(okEnvelope(snoozed, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/:id/complete', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const result = service.completeReminder(principal, String(req.params.id ?? ''));
      res.json(okEnvelope(result, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/dismiss', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const dismissed = service.dismissReminder(principal, String(req.params.id ?? ''));
      res.json(okEnvelope(dismissed, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      service.deleteReminder(principal, String(req.params.id ?? ''));
      res.json(okEnvelope({ deleted: true }, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/rules', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      res.json(okEnvelope(service.listRules(principal), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/rules',
    validateRequest({ body: CreateReminderRuleInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof CreateReminderRuleInputSchema>>(req);
        const created = service.createRule(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/rules/:ruleId',
    validateRequest({ body: UpdateReminderRuleInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpdateReminderRuleInputSchema>>(req);
        const updated = service.updateRule(principal, String(req.params.ruleId ?? ''), body);
        res.json(okEnvelope(updated, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/playbooks/apply',
    validateRequest({ body: ApplyPlaybookInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof ApplyPlaybookInputSchema>>(req);
        const created = service.applyPlaybookCadence(principal, body);
        res.status(201).json(okEnvelope(created, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/evaluate', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const report = service.evaluateApplicationsForReminders(principal);
      res.json(okEnvelope(report, undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/quiet-windows', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      res.json(okEnvelope(service.getQuietWindows(principal), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/quiet-windows',
    validateRequest({ body: UpsertQuietWindowsInputSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<z.infer<typeof UpsertQuietWindowsInputSchema>>(req);
        const saved = service.upsertQuietWindows(principal, body);
        res.json(okEnvelope(saved, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/analytics', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      res.json(okEnvelope(service.getAdherenceAnalytics(principal), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/digest', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const dateKey = typeof req.query.date === 'string' ? req.query.date : undefined;
      res.json(okEnvelope(service.generateDailyDigest(principal, dateKey), undefined, getRequestId(req, res)));
    } catch (err) {
      next(err);
    }
  });

  router.get('/calendar.ics', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const ics = service.exportIcs(principal);
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="application-reminders.ics"');
      res.send(ics);
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const principal = requirePrincipal(req);
      const csv = service.exportCsv(principal);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="application-reminders.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
