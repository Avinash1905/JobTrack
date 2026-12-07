import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { PlacementDrivesService } from './placement-drives.service.js';

const createCycleBody = z.object({
  name: z.string().trim().min(3).max(120),
  academicYear: z.string().trim().min(4).max(30),
  campusName: z.string().trim().min(2).max(120),
  targetPlacementPct: z.number().min(0).max(100).default(88),
  dreamTierThreshold: z.number().min(0).default(1200000),
  superDreamThreshold: z.number().min(0).default(2200000),
  maxOffersPerStudent: z.number().int().min(1).max(5).default(2),
});

const createCampaignBody = z.object({
  cycleId: z.string().min(3).max(80),
  companyName: z.string().trim().min(2).max(120),
  roleTitle: z.string().trim().min(2).max(120),
  ctcAnnual: z.number().min(0),
  baseSalaryAnnual: z.number().min(0).default(0),
  joiningBonus: z.number().min(0).default(0),
  equityAnnual: z.number().min(0).default(0),
  currency: z.string().trim().min(3).max(8).default('INR'),
  minCgpa: z.number().min(0).max(10).default(6.5),
  maxActiveBacklogs: z.number().int().min(0).max(20).default(0),
  allowedBranches: z.array(z.string().trim().min(1).max(20)).min(1).max(20),
  minTenthPct: z.number().min(0).max(100).default(60),
  minTwelfthPct: z.number().min(0).max(100).default(60),
  allowAlreadyPlacedUpgrade: z.boolean().default(true),
  intakeCapacity: z.number().int().min(1).max(500).default(15),
  driveDate: z.string().min(8).max(40),
  registrationDeadline: z.string().min(8).max(40),
  venue: z.string().trim().min(2).max(140).default('Placement Block / Hybrid'),
  isInternshipPpo: z.boolean().default(false),
});

const addRoundBody = z.object({
  roundOrder: z.number().int().min(1).max(20),
  roundName: z.string().trim().min(2).max(100),
  roundType: z.enum([
    'aptitude_test',
    'coding_oa',
    'group_discussion',
    'technical_interview',
    'system_design',
    'hr_managerial',
  ]),
  durationMinutes: z.number().int().min(10).max(360).default(45),
  cutoffScore: z.number().min(0).max(100).default(60),
  eliminationRateEst: z.number().min(0).max(1).default(0.45),
});

const createRoomBody = z.object({
  roomCode: z.string().trim().min(2).max(40),
  building: z.string().trim().min(2).max(80),
  capacity: z.number().int().min(1).max(200).default(1),
  panelLead: z.string().trim().min(2).max(100),
  mode: z.enum(['in_person', 'virtual', 'hybrid']).default('in_person'),
  meetingUrl: z.string().max(240).optional(),
});

const registerStudentBody = z.object({
  studentUserId: z.string().min(3).max(80).optional(),
  studentName: z.string().trim().min(2).max(120),
  rollNumber: z.string().trim().min(2).max(40),
  branch: z.string().trim().min(1).max(20),
  cgpa: z.number().min(0).max(10),
  activeBacklogs: z.number().int().min(0).max(20).default(0),
  tenthPct: z.number().min(0).max(100).default(75),
  twelfthPct: z.number().min(0).max(100).default(75),
  priorOffersCount: z.number().int().min(0).max(5).default(0),
  priorHighestCtc: z.number().min(0).default(0),
});

const scheduleSlotsBody = z.object({
  startIso: z.string().min(8).max(40),
  slotDurationMinutes: z.number().int().min(15).max(180).default(30),
  bufferMinutes: z.number().int().min(0).max(60).default(5),
});

const issueOfferBody = z.object({
  registrationId: z.string().min(3).max(80),
  offeredCtc: z.number().min(0),
  isPpo: z.boolean().default(false),
  decisionDeadline: z.string().min(8).max(40),
});

const respondOfferBody = z.object({
  status: z.enum(['accepted', 'declined', 'revoked']),
});

const listCampaignsQuery = z.object({
  cycleId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const exportQuery = z.object({ format: z.enum(['json', 'csv']).default('json') });
const idParams = z.object({ id: z.string().min(3).max(80) });

export function createPlacementDrivesRouter(db: DatabaseConnection, registry: OpenApiRegistry): Router {
  const service = new PlacementDrivesService(db);
  const router = Router();

  registry.registerMany([
    {
      method: 'get',
      path: '/api/v1/placement-drives/cycles',
      summary: 'List campus placement cycles and dream/super-dream policy thresholds',
      tags: ['Placement Management v2'],
      requiresAuth: true,
      responses: { '200': { description: 'Placement cycles' } },
    },
    {
      method: 'post',
      path: '/api/v1/placement-drives/campaigns/:id/schedule-slots',
      summary: 'Auto-assign conflict-free interview room slots for eligible drive candidates',
      tags: ['Placement Management v2'],
      requiresAuth: true,
      requestBodyDescription: 'Slot start timestamp, duration, and buffer minutes',
      responses: { '200': { description: 'Scheduled slot plan' } },
    },
  ]);

  router.get('/cycles', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listCycles(principal), undefined, getRequestId(req, res)));
  });

  router.post('/cycles', validateRequest({ body: createCycleBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createCycleBody>>(req);
    res.status(201).json(okEnvelope(service.createCycle(principal, body), undefined, getRequestId(req, res)));
  });

  router.get('/cycles/:id/analytics', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    res.json(okEnvelope(service.getCycleAnalytics(principal, params.id), undefined, getRequestId(req, res)));
  });

  router.get(
    '/cycles/:id/export',
    validateRequest({ params: idParams, query: exportQuery }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, query } = getValidated<unknown, z.infer<typeof exportQuery>, z.infer<typeof idParams>>(req);
      const artifact = service.exportCycleAnalytics(principal, params.id, query.format);
      res.setHeader('Content-Type', artifact.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
      res.send(artifact.body);
    }
  );

  router.get('/cycles/:id/rooms', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    res.json(okEnvelope(service.listRooms(principal, params.id), undefined, getRequestId(req, res)));
  });

  router.post(
    '/cycles/:id/rooms',
    validateRequest({ params: idParams, body: createRoomBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof createRoomBody>, unknown, z.infer<typeof idParams>>(req);
      res.status(201).json(okEnvelope(service.createRoom(principal, params.id, body), undefined, getRequestId(req, res)));
    }
  );

  router.get('/campaigns', validateRequest({ query: listCampaignsQuery }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof listCampaignsQuery>>(req);
    const result = service.listCampaigns(principal, query.cycleId, query.page, query.pageSize);
    res.json(paginatedEnvelope(result.rows, result.pagination, getRequestId(req, res)));
  });

  router.post('/campaigns', validateRequest({ body: createCampaignBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createCampaignBody>>(req);
    res.status(201).json(okEnvelope(service.createCampaign(principal, body), undefined, getRequestId(req, res)));
  });

  router.get('/campaigns/:id/rounds', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    res.json(okEnvelope(service.listCampaignRounds(principal, params.id), undefined, getRequestId(req, res)));
  });

  router.post(
    '/campaigns/:id/rounds',
    validateRequest({ params: idParams, body: addRoundBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof addRoundBody>, unknown, z.infer<typeof idParams>>(req);
      res.status(201).json(
        okEnvelope(service.addCampaignRound(principal, params.id, body), undefined, getRequestId(req, res))
      );
    }
  );

  router.get('/campaigns/:id/registrations', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    res.json(okEnvelope(service.listRegistrations(principal, params.id), undefined, getRequestId(req, res)));
  });

  router.post(
    '/campaigns/:id/registrations',
    validateRequest({ params: idParams, body: registerStudentBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<
        z.infer<typeof registerStudentBody>,
        unknown,
        z.infer<typeof idParams>
      >(req);
      res.status(201).json(
        okEnvelope(service.registerStudent(principal, params.id, body), undefined, getRequestId(req, res))
      );
    }
  );

  router.post(
    '/campaigns/:id/schedule-slots',
    validateRequest({ params: idParams, body: scheduleSlotsBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof scheduleSlotsBody>, unknown, z.infer<typeof idParams>>(
        req
      );
      res.json(
        okEnvelope(service.autoScheduleInterviewSlots(principal, params.id, body), undefined, getRequestId(req, res))
      );
    }
  );

  router.post(
    '/campaigns/:id/offers',
    validateRequest({ params: idParams, body: issueOfferBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof issueOfferBody>, unknown, z.infer<typeof idParams>>(req);
      res.status(201).json(
        okEnvelope(service.issueOffer(principal, params.id, body), undefined, getRequestId(req, res))
      );
    }
  );

  router.patch(
    '/offers/:id',
    validateRequest({ params: idParams, body: respondOfferBody }),
    (req, res) => {
      const principal = requirePrincipal(req);
      const { params, body } = getValidated<z.infer<typeof respondOfferBody>, unknown, z.infer<typeof idParams>>(req);
      res.json(okEnvelope(service.respondToOffer(principal, params.id, body.status), undefined, getRequestId(req, res)));
    }
  );

  return router;
}
