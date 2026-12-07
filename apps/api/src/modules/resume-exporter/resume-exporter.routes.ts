import { Router } from 'express';
import { z } from 'zod';
import { okEnvelope, paginatedEnvelope } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import { getRequestId } from '../../http/context.js';
import { getValidated, validateRequest } from '../../http/middleware.js';
import type { OpenApiRegistry } from '../../http/openapi.js';
import { requirePrincipal } from '../auth/auth.middleware.js';
import { ResumeExporterStudioService } from './resume-exporter.service.js';

const themeEnum = z.enum([
  'ats_classic',
  'modern_tech',
  'executive_clean',
  'academic_cv',
  'minimal_mono',
  'product_editorial',
  'two_column_compact',
  'swiss_grid',
]);

const formatEnum = z.enum(['html_print', 'markdown', 'latex', 'json_resume', 'plain_ats']);
const fontEnum = z.enum(['inter', 'georgia', 'merriweather', 'jetbrains_mono', 'source_serif', 'ibm_plex']);
const sectionEnum = z.enum(['summary', 'experience', 'projects', 'skills', 'education', 'certifications']);

const documentSchema = z.object({
  fullName: z.string().min(1).max(120),
  headline: z.string().max(180).default(''),
  email: z.string().max(140).default(''),
  phone: z.string().max(50).optional(),
  location: z.string().max(100).optional(),
  websiteUrl: z.string().max(200).optional(),
  linkedinUrl: z.string().max(200).optional(),
  githubUrl: z.string().max(200).optional(),
  summary: z.string().max(3000).default(''),
  skills: z.array(z.string().max(60)).max(60).default([]),
  experience: z
    .array(
      z.object({
        company: z.string().max(120),
        role: z.string().max(120),
        location: z.string().max(100).optional(),
        startDate: z.string().max(30),
        endDate: z.string().max(30),
        bullets: z.array(z.string().max(500)).max(20),
      })
    )
    .max(20)
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string().max(120),
        summary: z.string().max(600),
        stack: z.array(z.string().max(50)).max(20).default([]),
        highlights: z.array(z.string().max(400)).max(10).default([]),
      })
    )
    .max(15)
    .default([]),
  education: z
    .array(
      z.object({
        institution: z.string().max(140),
        degree: z.string().max(120),
        fieldOfStudy: z.string().max(120).optional(),
        graduationDate: z.string().max(30),
        gpaLabel: z.string().max(30).optional(),
      })
    )
    .max(10)
    .default([]),
});

const createProfileBody = z.object({
  resumeId: z.string().min(3).max(80).optional(),
  name: z.string().trim().min(2).max(100),
  themeKey: themeEnum.default('ats_classic'),
  paperSize: z.enum(['letter', 'a4']).default('letter'),
  fontFamily: fontEnum.default('inter'),
  fontSizePt: z.number().min(8.5).max(13.0).default(10.5),
  lineHeight: z.number().min(1.1).max(1.8).default(1.38),
  marginMm: z.number().int().min(8).max(30).default(14),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#1e293b'),
  sectionOrder: z.array(sectionEnum).min(1).max(6).default([
    'summary',
    'experience',
    'projects',
    'skills',
    'education',
    'certifications',
  ]),
  redactedFields: z.array(z.string()).max(4).default([]),
  includeQrPortfolio: z.boolean().default(false),
  targetPageCount: z.number().int().min(1).max(4).default(1),
});

const compileExportBody = z.object({
  profileId: z.string().min(3).max(80).optional(),
  resumeId: z.string().min(3).max(80).optional(),
  exportFormat: formatEnum,
  themeKey: themeEnum.optional(),
  paperSize: z.enum(['letter', 'a4']).optional(),
  redactedFields: z.array(z.string()).optional(),
  document: documentSchema.optional(),
});

const auditBody = z.object({
  themeKey: themeEnum.default('ats_classic'),
  document: documentSchema,
});

const shareLinkBody = z.object({
  artifactId: z.string().min(3).max(80),
  label: z.string().trim().min(2).max(100),
  hideContactPii: z.boolean().default(true),
  expiresAt: z.string().optional(),
});

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const idParams = z.object({ id: z.string().min(3).max(80) });

export function createResumeExporterStudioRouter(db: DatabaseConnection, registry: OpenApiRegistry): Router {
  const service = new ResumeExporterStudioService(db);
  const router = Router();

  registry.registerMany([
    {
      method: 'post',
      path: '/api/v1/resume-exporter/compile',
      summary: 'Compile resume into HTML print, LaTeX, Markdown, JSON-Resume, or plain ATS with ATS audit',
      tags: ['Resume Export Studio'],
      requiresAuth: true,
      responses: { '201': { description: 'Compiled export job, artifact, and ATS audit' } },
    },
    {
      method: 'post',
      path: '/api/v1/resume-exporter/audit',
      summary: 'Run ATS parser safety, action-verb, and quantification audit on a resume document',
      tags: ['Resume Export Studio'],
      requiresAuth: true,
      responses: { '200': { description: 'ATS compliance audit report' } },
    },
  ]);

  router.get('/profiles', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listProfiles(principal), undefined, getRequestId(req, res)));
  });

  router.post('/profiles', validateRequest({ body: createProfileBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof createProfileBody>>(req);
    res.status(201).json(okEnvelope(service.createProfile(principal, body), undefined, getRequestId(req, res)));
  });

  router.delete('/profiles/:id', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    service.deleteProfile(principal, params.id);
    res.json(okEnvelope({ deleted: true, id: params.id }, undefined, getRequestId(req, res)));
  });

  router.post('/compile', validateRequest({ body: compileExportBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof compileExportBody>>(req);
    const result = service.compileAndPersistExport(principal, body);
    res.status(201).json(okEnvelope(result, undefined, getRequestId(req, res)));
  });

  router.get('/jobs', validateRequest({ query: paginationQuery }), (req, res) => {
    const principal = requirePrincipal(req);
    const { query } = getValidated<unknown, z.infer<typeof paginationQuery>>(req);
    const result = service.listJobs(principal, query.page, query.pageSize);
    res.json(paginatedEnvelope(result.rows, result.pagination, getRequestId(req, res)));
  });

  router.get('/artifacts/:id/download', validateRequest({ params: idParams }), (req, res) => {
    const principal = requirePrincipal(req);
    const { params } = getValidated<unknown, unknown, z.infer<typeof idParams>>(req);
    const artifact = service.getArtifact(principal, params.id);
    res.setHeader('Content-Type', artifact.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
    res.send(artifact.content_text);
  });

  router.post('/audit', validateRequest({ body: auditBody }), (req, res) => {
    requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof auditBody>>(req);
    res.json(okEnvelope(service.auditDocument(body.document, body.themeKey), undefined, getRequestId(req, res)));
  });

  router.get('/share-links', (req, res) => {
    const principal = requirePrincipal(req);
    res.json(okEnvelope(service.listShareLinks(principal), undefined, getRequestId(req, res)));
  });

  router.post('/share-links', validateRequest({ body: shareLinkBody }), (req, res) => {
    const principal = requirePrincipal(req);
    const { body } = getValidated<z.infer<typeof shareLinkBody>>(req);
    res.status(201).json(
      okEnvelope(
        service.createShareLink(principal, body.artifactId, body.label, body.hideContactPii, body.expiresAt),
        undefined,
        getRequestId(req, res)
      )
    );
  });

  return router;
}
