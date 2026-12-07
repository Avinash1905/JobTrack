import { z } from 'zod';

export const CreateWebhookSchema = z.object({
  url: z.string().url(),
  events: z.array(z.string().min(3)).min(1).max(30),
});

export interface WebhookRecord {
  id: string;
  userId: string;
  url: string;
  secret: string;
  events: string[];
  isActive: boolean;
  failureCount: number;
  lastDeliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDeliveryRecord {
  id: string;
  webhookId: string;
  eventType: string;
  payload: Record<string, unknown>;
  signature: string;
  status: 'pending' | 'delivered' | 'failed' | 'dead_letter';
  attemptCount: number;
  responseStatus: number | null;
  errorMessage: string | null;
  nextRetryAt: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

export interface ImportJobRecord {
  id: string;
  userId: string;
  entityType: 'jobs' | 'applications' | 'contacts' | 'students';
  format: 'csv' | 'json';
  totalRows: number;
  importedRows: number;
  failedRows: number;
  errors: Array<{ row: number; message: string }>;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  completedAt: string | null;
}
