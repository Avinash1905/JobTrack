import { z } from 'zod';

export const ImportEntitySchema = z.enum([
  'applications',
  'jobs',
  'recruiter_contacts',
  'interviews',
  'salary_offers',
]);
export type ImportEntity = z.infer<typeof ImportEntitySchema>;

export const DedupeStrategySchema = z.enum([
  'skip',
  'overwrite',
  'merge_non_empty',
  'create_new',
]);
export type DedupeStrategy = z.infer<typeof DedupeStrategySchema>;

export const TransformRuleSchema = z.object({
  field: z.string().trim().min(1),
  operation: z.enum([
    'trim',
    'uppercase',
    'lowercase',
    'titlecase',
    'default_if_empty',
    'strip_currency',
    'normalize_date',
    'split_tags',
  ]),
  argument: z.string().optional(),
});
export type TransformRuleInput = z.infer<typeof TransformRuleSchema>;

export const StageCsvBatchInputSchema = z.object({
  targetEntity: ImportEntitySchema,
  fileName: z.string().trim().min(1).max(200).default('import.csv'),
  rawCsv: z.string().min(1).max(2_500_000),
  delimiter: z.string().max(4).optional(),
  dedupeStrategy: DedupeStrategySchema.default('skip'),
  profileId: z.string().optional(),
  columnMapping: z.record(z.string(), z.string()).optional(),
  transformRules: z.array(TransformRuleSchema).default([]),
});
export type StageCsvBatchInput = z.infer<typeof StageCsvBatchInputSchema>;

export const UpdateBatchMappingInputSchema = z.object({
  columnMapping: z.record(z.string(), z.string()),
  transformRules: z.array(TransformRuleSchema).default([]),
  dedupeStrategy: DedupeStrategySchema.optional(),
});
export type UpdateBatchMappingInput = z.infer<typeof UpdateBatchMappingInputSchema>;

export const ResolveRowActionInputSchema = z.object({
  resolutions: z
    .array(
      z.object({
        rowId: z.string().min(4),
        action: z.enum(['insert', 'skip', 'overwrite', 'merge', 'rejected']),
      })
    )
    .min(1)
    .max(500),
});
export type ResolveRowActionInput = z.infer<typeof ResolveRowActionInputSchema>;

export const CreateImportProfileInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  targetEntity: ImportEntitySchema,
  delimiter: z.string().min(1).max(4).default(','),
  columnMapping: z.record(z.string(), z.string()),
  transformRules: z.array(TransformRuleSchema).default([]),
  dedupeStrategy: DedupeStrategySchema.default('skip'),
});
export type CreateImportProfileInput = z.infer<typeof CreateImportProfileInputSchema>;

export const ListBatchesQuerySchema = z.object({
  targetEntity: ImportEntitySchema.optional(),
  status: z.enum(['staged', 'validated', 'committed', 'partially_committed', 'rolled_back', 'failed']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListBatchesQuery = z.infer<typeof ListBatchesQuerySchema>;

export interface CsvImportProfileRow {
  id: string;
  user_id: string;
  name: string;
  target_entity: ImportEntity;
  delimiter: string;
  column_mapping_json: string;
  transform_rules_json: string;
  dedupe_strategy: DedupeStrategy;
  usage_count: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CsvImportBatchRow {
  id: string;
  user_id: string;
  profile_id: string | null;
  target_entity: ImportEntity;
  file_name: string;
  delimiter: string;
  dedupe_strategy: DedupeStrategy;
  status: 'staged' | 'validated' | 'committed' | 'partially_committed' | 'rolled_back' | 'failed';
  total_rows: number;
  valid_rows: number;
  warning_rows: number;
  error_rows: number;
  duplicate_rows: number;
  committed_rows: number;
  skipped_rows: number;
  detected_headers_json: string;
  column_mapping_json: string;
  transform_rules_json: string;
  committed_entity_ids_json: string;
  created_at: string;
  committed_at: string | null;
  rolled_back_at: string | null;
  updated_at: string;
}

export interface CsvImportRowDb {
  id: string;
  batch_id: string;
  row_number: number;
  raw_data_json: string;
  normalized_data_json: string;
  validation_status: 'valid' | 'warning' | 'error' | 'duplicate';
  errors_json: string;
  warnings_json: string;
  dedupe_fingerprint: string | null;
  matched_existing_id: string | null;
  resolution_action: 'insert' | 'skip' | 'overwrite' | 'merge' | 'rejected';
  committed_entity_id: string | null;
  created_at: string;
}

export interface CsvImportBatchRecord {
  id: string;
  userId: string;
  profileId: string | null;
  targetEntity: ImportEntity;
  fileName: string;
  delimiter: string;
  dedupeStrategy: DedupeStrategy;
  status: CsvImportBatchRow['status'];
  totalRows: number;
  validRows: number;
  warningRows: number;
  errorRows: number;
  duplicateRows: number;
  committedRows: number;
  skippedRows: number;
  detectedHeaders: string[];
  columnMapping: Record<string, string>;
  transformRules: TransformRuleInput[];
  committedEntityIds: string[];
  createdAt: string;
  committedAt: string | null;
  rolledBackAt: string | null;
  updatedAt: string;
}

export interface CsvImportStagedRowRecord {
  id: string;
  batchId: string;
  rowNumber: number;
  rawData: Record<string, string>;
  normalizedData: Record<string, unknown>;
  validationStatus: 'valid' | 'warning' | 'error' | 'duplicate';
  errors: Array<{ field: string; code: string; message: string }>;
  warnings: Array<{ field: string; message: string }>;
  dedupeFingerprint: string | null;
  matchedExistingId: string | null;
  resolutionAction: 'insert' | 'skip' | 'overwrite' | 'merge' | 'rejected';
  committedEntityId: string | null;
}
