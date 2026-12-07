import { ResilientSdkTransport } from './transport.js';

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export class JobTrackFullSdk {
  public readonly transport: ResilientSdkTransport;

  constructor(options: {
    baseUrl: string;
    token?: string;
    apiKey?: string;
    fetchImpl?: typeof fetch;
  }) {
    this.transport = new ResilientSdkTransport(options);
  }

  readonly profiles = {
    getMine: () => this.transport.request<Record<string, unknown>>('GET', '/api/v1/profiles/me'),
    updateMine: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('PUT', '/api/v1/profiles/me', input),
    getPublicByHandle: (handle: string) =>
      this.transport.request<Record<string, unknown>>('GET', `/api/v1/profiles/public/${encodeURIComponent(handle)}`, undefined, {
        useETagCache: true,
      }),
  };

  readonly interviews = {
    list: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/interviews'),
    schedule: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/interviews', input),
    listQuestions: (category?: string) =>
      this.transport.request<Array<Record<string, unknown>>>(
        'GET',
        `/api/v1/interviews/questions${category ? `?category=${encodeURIComponent(category)}` : ''}`,
      ),
    createStarStory: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/interviews/star-stories', input),
    recordMockEvaluation: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/interviews/mock-evaluations', input),
  };

  readonly skills = {
    listCatalog: () =>
      this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/skills/catalog', undefined, {
        useETagCache: true,
      }),
    listMine: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/skills/me'),
    upsertMine: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/skills/me', input),
    listRoadmaps: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/skills/roadmaps'),
    createRoadmap: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/skills/roadmaps', input),
  };

  readonly companies = {
    list: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/companies'),
    create: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/companies', input),
    addRecruiterContact: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/companies/contacts', input),
    logOutreach: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/companies/outreach', input),
  };

  readonly placement = {
    listDrives: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/placement/drives'),
    createDrive: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/placement/drives', input),
    registerForDrive: (driveId: string) =>
      this.transport.request<Record<string, unknown>>('POST', `/api/v1/placement/drives/${driveId}/register`),
    getCohortStats: () =>
      this.transport.request<Record<string, unknown>>('GET', '/api/v1/placement/analytics'),
  };

  readonly mentorship = {
    listLinks: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/mentorship/links'),
    createLink: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/mentorship/links', input),
    addFeedback: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/mentorship/feedback', input),
    submitCheckin: (linkId: string, input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', `/api/v1/mentorship/links/${linkId}/checkins`, input),
  };

  readonly connectors = {
    list: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/connectors'),
    create: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/connectors', input),
    ingest: (connectorId: string, payload: unknown, expireMissing = false) =>
      this.transport.request<Record<string, unknown>>('POST', `/api/v1/connectors/${connectorId}/ingest`, {
        payload,
        expireMissing,
      }),
  };

  readonly notifications = {
    listInbox: (unreadOnly = false) =>
      this.transport.request<PaginatedResponse<Record<string, unknown>>>(
        'GET',
        `/api/v1/notifications?unreadOnly=${String(unreadOnly)}`,
      ),
    markRead: (id: string) =>
      this.transport.request<Record<string, unknown>>('POST', `/api/v1/notifications/${id}/read`),
    markAllRead: () => this.transport.request<Record<string, unknown>>('POST', '/api/v1/notifications/read-all'),
  };

  readonly billing = {
    listPlans: () =>
      this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/billing/plans', undefined, {
        useETagCache: true,
      }),
    getCurrentSubscription: () =>
      this.transport.request<Record<string, unknown>>('GET', '/api/v1/billing/subscription'),
    subscribe: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/billing/subscribe', input),
  };

  readonly integrations = {
    exportApplicationsCsv: () =>
      this.transport.request<{ csv: string }>('GET', '/api/v1/integrations/export/applications.csv'),
    listWebhooks: () => this.transport.request<Array<Record<string, unknown>>>('GET', '/api/v1/integrations/webhooks'),
    createWebhook: (input: Record<string, unknown>) =>
      this.transport.request<Record<string, unknown>>('POST', '/api/v1/integrations/webhooks', input),
  };

  readonly admin = {
    getOverview: () => this.transport.request<Record<string, unknown>>('GET', '/api/v1/admin/overview'),
    listUsers: (page = 1) =>
      this.transport.request<PaginatedResponse<Record<string, unknown>>>('GET', `/api/v1/admin/users?page=${page}`),
    listAuditLogs: (page = 1) =>
      this.transport.request<PaginatedResponse<Record<string, unknown>>>('GET', `/api/v1/audit-logs?page=${page}`),
  };
}
