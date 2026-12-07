import { Router } from 'express';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import type { UserPreferencesService } from './user-preferences.service.js';
import {
  auditQuerySchema,
  channelIdParamSchema,
  createChannelSchema,
  createPresetSchema,
  presetIdParamSchema,
  simulateQuietHoursSchema,
  updateAccessibilitySchema,
  updatePrivacyConsentsSchema,
  updateProfileSettingsSchema,
  upsertNotificationPoliciesSchema,
  type AuditQueryParams,
  type CreateChannelBody,
  type CreatePresetBody,
  type SimulateQuietHoursBody,
  type UpdateAccessibilityBody,
  type UpdatePrivacyConsentsBody,
  type UpdateProfileSettingsBody,
  type UpsertNotificationPoliciesBody,
} from './user-preferences.types.js';

export function createUserPreferencesRouter(
  deps: {
    userPreferencesService: UserPreferencesService;
    authenticate: ReturnType<typeof import('../auth/auth.middleware.js').createAuthenticateMiddleware>;
  },
  registry: OpenApiRegistry
): Router {
  const router = Router();
  router.use(deps.authenticate);

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/user-preferences/bundle',
      summary: 'Get complete user settings bundle including profile, accessibility, notifications, privacy, and posture score',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Complete settings bundle' } },
    },
    {
      method: 'patch',
      path: '/api/v1/user-preferences/profile',
      summary: 'Update user locale, theme, job search privacy, AI copilot, and security posture preferences',
      tags: ['User Settings'],
      requiresAuth: true,
      requestBodyDescription: 'Partial user settings profile update payload',
      responses: { '200': { description: 'Updated settings bundle' } },
    },
    {
      method: 'patch',
      path: '/api/v1/user-preferences/accessibility',
      summary: 'Update user accessibility profile and compute WCAG readability metrics',
      tags: ['User Settings'],
      requiresAuth: true,
      requestBodyDescription: 'Accessibility profile fields',
      responses: { '200': { description: 'Updated accessibility profile and readability report' } },
    },
    {
      method: 'put',
      path: '/api/v1/user-preferences/notifications',
      summary: 'Upsert per-category notification channels, cadence, and quiet hours',
      tags: ['User Settings'],
      requiresAuth: true,
      requestBodyDescription: 'Array of notification policy objects',
      responses: { '200': { description: 'Updated notification policies' } },
    },
    {
      method: 'post',
      path: '/api/v1/user-preferences/notifications/simulate',
      summary: 'Simulate whether an alert would dispatch immediately or defer for quiet hours/digest',
      tags: ['User Settings'],
      requiresAuth: true,
      requestBodyDescription: 'Notification dispatch simulation parameters',
      responses: { '200': { description: 'Dispatch simulation decision' } },
    },
    {
      method: 'put',
      path: '/api/v1/user-preferences/privacy/consents',
      summary: 'Update GDPR and telemetry consent records with legal basis audit',
      tags: ['User Settings'],
      requiresAuth: true,
      requestBodyDescription: 'Consent toggle array',
      responses: { '200': { description: 'Updated privacy consents' } },
    },
    {
      method: 'get',
      path: '/api/v1/user-preferences/presets',
      summary: 'List user saved configuration presets',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Saved presets' } },
    },
    {
      method: 'post',
      path: '/api/v1/user-preferences/presets',
      summary: 'Snapshot current settings into a reusable preset',
      tags: ['User Settings'],
      requiresAuth: true,
      requestBodyDescription: 'Preset metadata and optional payload',
      responses: { '201': { description: 'Preset created' } },
    },
    {
      method: 'post',
      path: '/api/v1/user-preferences/presets/:presetId/apply',
      summary: 'Apply a built-in or user-saved settings preset',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Preset applied' } },
    },
    {
      method: 'get',
      path: '/api/v1/user-preferences/channels',
      summary: 'List connected notification delivery channels',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Connected channels' } },
    },
    {
      method: 'post',
      path: '/api/v1/user-preferences/channels',
      summary: 'Register a new masked delivery channel',
      tags: ['User Settings'],
      requiresAuth: true,
      requestBodyDescription: 'Channel label, type, and destination',
      responses: { '201': { description: 'Channel created' } },
    },
    {
      method: 'post',
      path: '/api/v1/user-preferences/channels/:channelId/test',
      summary: 'Verify and health-check a connected channel',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Channel verified' } },
    },
    {
      method: 'delete',
      path: '/api/v1/user-preferences/channels/:channelId',
      summary: 'Remove a connected notification channel',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Channel deleted' } },
    },
    {
      method: 'get',
      path: '/api/v1/user-preferences/audit',
      summary: 'Paginated settings change audit log',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Audit log entries' } },
    },
    {
      method: 'get',
      path: '/api/v1/user-preferences/export',
      summary: 'Export complete portable JSON settings bundle',
      tags: ['User Settings'],
      requiresAuth: true,
      responses: { '200': { description: 'Portable settings archive' } },
    },
  ]);

  router.get('/bundle', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.userPreferencesService.getFullSettingsBundle(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.patch(
    '/profile',
    validateRequest({ body: updateProfileSettingsSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<UpdateProfileSettingsBody>(req);
        const requestId = getRequestId(req, res);
        const data = deps.userPreferencesService.updateProfileSettings(principal, body, requestId);
        res.json(okEnvelope(data, undefined, requestId));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/accessibility',
    validateRequest({ body: updateAccessibilitySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<UpdateAccessibilityBody>(req);
        const requestId = getRequestId(req, res);
        const data = deps.userPreferencesService.updateAccessibility(principal, body, requestId);
        res.json(okEnvelope(data, undefined, requestId));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/notifications',
    validateRequest({ body: upsertNotificationPoliciesSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<UpsertNotificationPoliciesBody>(req);
        const requestId = getRequestId(req, res);
        const data = deps.userPreferencesService.upsertNotificationPolicies(principal, body, requestId);
        res.json(okEnvelope(data, undefined, requestId));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/notifications/simulate',
    validateRequest({ body: simulateQuietHoursSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<SimulateQuietHoursBody>(req);
        const data = deps.userPreferencesService.simulateNotificationPolicy(principal, body);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/privacy/consents',
    validateRequest({ body: updatePrivacyConsentsSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<UpdatePrivacyConsentsBody>(req);
        const requestId = getRequestId(req, res);
        const data = deps.userPreferencesService.updatePrivacyConsents(principal, body, {
          ipAddress: req.ip,
          userAgent: req.header('user-agent'),
          requestId,
        });
        res.json(okEnvelope(data, undefined, requestId));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/presets', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.userPreferencesService.listPresets(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post(
    '/presets',
    validateRequest({ body: createPresetSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreatePresetBody>(req);
        const requestId = getRequestId(req, res);
        const data = deps.userPreferencesService.createPreset(principal, body, requestId);
        res.status(201).json(okEnvelope(data, undefined, requestId));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/presets/:presetId/apply',
    validateRequest({ params: presetIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { presetId: string }>(req);
        const requestId = getRequestId(req, res);
        const data = deps.userPreferencesService.applyPreset(principal, params.presetId, requestId);
        res.json(okEnvelope(data, undefined, requestId));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/channels', (req, res) => {
    const principal = requirePrincipal(req);
    const data = deps.userPreferencesService.listConnectedChannels(principal);
    res.json(okEnvelope(data, undefined, getRequestId(req, res)));
  });

  router.post(
    '/channels',
    validateRequest({ body: createChannelSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { body } = getValidated<CreateChannelBody>(req);
        const data = deps.userPreferencesService.addConnectedChannel(principal, body);
        res.status(201).json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/channels/:channelId/test',
    validateRequest({ params: channelIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { channelId: string }>(req);
        const data = deps.userPreferencesService.testConnectedChannel(principal, params.channelId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/channels/:channelId',
    validateRequest({ params: channelIdParamSchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { params } = getValidated<unknown, unknown, { channelId: string }>(req);
        const data = deps.userPreferencesService.deleteConnectedChannel(principal, params.channelId);
        res.json(okEnvelope(data, undefined, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/audit',
    validateRequest({ query: auditQuerySchema }),
    (req, res, next) => {
      try {
        const principal = requirePrincipal(req);
        const { query } = getValidated<unknown, AuditQueryParams>(req);
        const result = deps.userPreferencesService.listAuditTrail(principal, query);
        res.json(paginatedEnvelope(result.items, result.pagination, getRequestId(req, res)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/export', (req, res) => {
    const principal = requirePrincipal(req);
    const requestId = getRequestId(req, res);
    const data = deps.userPreferencesService.exportSettingsArchive(principal, requestId);
    res.json(okEnvelope(data, undefined, requestId));
  });

  return router;
}
