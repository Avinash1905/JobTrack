import { z } from 'zod';

export const ImportTargetEntitySchema = z.enum([
  'applications',
  'jobs',
  'recruiter_contacts',
  'interviews',
  'salary_offers',
]);
export type ImportTargetEntity = z.infer<typeof ImportTargetEntitySchema>;

export const DedupeStrategySchema = z.enum([
  'skip',
  'overwrite',
  'merge_non_empty',
  'create_new',
]);
export type DedupeStrategy = z.infer<typeof DedupeStrategySchema>;

export const TransformOperationSchema = z.enum([
  'trim',
  'uppercase',
  'lowercase',
  'titlecase',
  'default_if_empty',
  'strip_currency',
  'normalize_date',
  'split_tags',
]);
export type TransformOperation = z.infer<typeof TransformOperationSchema>;

export interface TransformRule {
  field: string;
  operation: TransformOperation;
  argument?: string;
}

export interface TargetSchemaField {
  key: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'url' | 'email' | 'enum' | 'tags';
  required: boolean;
  enumValues?: readonly string[];
  aliases: readonly string[];
  description: string;
}

export const IMPORT_ENTITY_SCHEMAS: Record<ImportTargetEntity, readonly TargetSchemaField[]> = {
  applications: [
    { key: 'companyName', label: 'Company Name', type: 'string', required: true, aliases: ['company', 'employer', 'organization', 'company_name', 'org'], description: 'Target hiring company' },
    { key: 'jobTitle', label: 'Job Title', type: 'string', required: true, aliases: ['title', 'role', 'position', 'job_title', 'role_title'], description: 'Role or position name' },
    { key: 'status', label: 'Pipeline Status', type: 'enum', required: false, enumValues: ['saved', 'preparing', 'applied', 'screening', 'assessment', 'interviewing', 'final_round', 'offer_received', 'offer_accepted', 'rejected', 'withdrawn'], aliases: ['stage', 'current_stage', 'state', 'application_status'], description: 'Canonical pipeline stage' },
    { key: 'location', label: 'Location', type: 'string', required: false, aliases: ['city', 'office', 'geo', 'work_location'], description: 'City or remote designation' },
    { key: 'workMode', label: 'Work Mode', type: 'enum', required: false, enumValues: ['remote', 'hybrid', 'onsite'], aliases: ['work_mode', 'remote_type', 'arrangement'], description: 'remote, hybrid, or onsite' },
    { key: 'priority', label: 'Priority', type: 'enum', required: false, enumValues: ['low', 'medium', 'high', 'urgent'], aliases: ['urgency', 'tier', 'rank'], description: 'Application priority' },
    { key: 'expectedSalary', label: 'Expected Salary', type: 'number', required: false, aliases: ['salary', 'comp', 'target_comp', 'compensation', 'pay'], description: 'Annual base or target compensation' },
    { key: 'appliedAt', label: 'Applied Date', type: 'date', required: false, aliases: ['applied_date', 'date_applied', 'submitted_at', 'date'], description: 'ISO or calendar date applied' },
    { key: 'jobUrl', label: 'Posting URL', type: 'url', required: false, aliases: ['url', 'link', 'posting_link', 'job_link'], description: 'Direct job requisition URL' },
    { key: 'source', label: 'Source', type: 'string', required: false, aliases: ['channel', 'origin', 'board', 'referral'], description: 'Where the role was discovered' },
    { key: 'tags', label: 'Tags', type: 'tags', required: false, aliases: ['labels', 'keywords', 'categories'], description: 'Comma or semicolon delimited tags' },
  ],
  jobs: [
    { key: 'companyName', label: 'Company Name', type: 'string', required: true, aliases: ['company', 'employer', 'org'], description: 'Hiring organization' },
    { key: 'title', label: 'Job Title', type: 'string', required: true, aliases: ['job_title', 'role', 'position'], description: 'Requisition title' },
    { key: 'location', label: 'Location', type: 'string', required: true, aliases: ['city', 'region', 'office'], description: 'Primary job location' },
    { key: 'workMode', label: 'Work Mode', type: 'enum', required: false, enumValues: ['remote', 'hybrid', 'onsite'], aliases: ['work_mode', 'remote'], description: 'Work arrangement' },
    { key: 'employmentType', label: 'Employment Type', type: 'enum', required: false, enumValues: ['full_time', 'part_time', 'internship', 'contract', 'freelance'], aliases: ['type', 'employment_type', 'contract_type'], description: 'Employment classification' },
    { key: 'experienceLevel', label: 'Seniority', type: 'enum', required: false, enumValues: ['intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive'], aliases: ['level', 'seniority', 'experience'], description: 'Experience band' },
    { key: 'salaryMin', label: 'Salary Min', type: 'number', required: false, aliases: ['min_salary', 'comp_min', 'base_min'], description: 'Lower salary bound' },
    { key: 'salaryMax', label: 'Salary Max', type: 'number', required: false, aliases: ['max_salary', 'comp_max', 'base_max'], description: 'Upper salary bound' },
    { key: 'applyUrl', label: 'Apply URL', type: 'url', required: false, aliases: ['url', 'apply_link', 'link'], description: 'Application link' },
    { key: 'description', label: 'Description', type: 'string', required: false, aliases: ['summary', 'jd', 'details'], description: 'Role overview' },
  ],
  recruiter_contacts: [
    { key: 'fullName', label: 'Full Name', type: 'string', required: true, aliases: ['name', 'recruiter_name', 'contact_name'], description: 'Recruiter full name' },
    { key: 'companyName', label: 'Company', type: 'string', required: true, aliases: ['company', 'employer', 'agency'], description: 'Company or agency' },
    { key: 'email', label: 'Email', type: 'email', required: false, aliases: ['email_address', 'mail', 'work_email'], description: 'Contact email' },
    { key: 'phone', label: 'Phone', type: 'string', required: false, aliases: ['phone_number', 'mobile', 'tel'], description: 'Phone number' },
    { key: 'title', label: 'Title', type: 'string', required: false, aliases: ['role', 'job_title', 'headline'], description: 'Recruiter role title' },
    { key: 'linkedinUrl', label: 'LinkedIn URL', type: 'url', required: false, aliases: ['linkedin', 'profile_url', 'social_url'], description: 'LinkedIn profile link' },
    { key: 'relationshipStrength', label: 'Relationship', type: 'enum', required: false, enumValues: ['cold', 'warm', 'strong'], aliases: ['strength', 'warmth', 'tier'], description: 'cold, warm, or strong' },
    { key: 'notes', label: 'Notes', type: 'string', required: false, aliases: ['context', 'comments', 'summary'], description: 'Outreach context' },
  ],
  interviews: [
    { key: 'companyName', label: 'Company', type: 'string', required: true, aliases: ['company', 'employer'], description: 'Interviewing company' },
    { key: 'roleTitle', label: 'Role Title', type: 'string', required: true, aliases: ['role', 'position', 'title'], description: 'Target role' },
    { key: 'roundName', label: 'Round Name', type: 'string', required: true, aliases: ['round', 'stage', 'step'], description: 'e.g. System Design' },
    { key: 'interviewType', label: 'Interview Type', type: 'enum', required: false, enumValues: ['recruiter_screen', 'technical_phone', 'coding_challenge', 'system_design', 'behavioral', 'hiring_manager', 'panel', 'hr_final'], aliases: ['type', 'format'], description: 'Round category' },
    { key: 'scheduledStart', label: 'Start Time', type: 'date', required: true, aliases: ['start', 'date', 'scheduled_at', 'time'], description: 'ISO timestamp or date' },
    { key: 'locationOrLink', label: 'Meeting Link', type: 'string', required: false, aliases: ['link', 'zoom', 'meet_url', 'location'], description: 'Video call URL or room' },
  ],
  salary_offers: [
    { key: 'companyName', label: 'Company', type: 'string', required: true, aliases: ['company', 'employer'], description: 'Offering company' },
    { key: 'roleTitle', label: 'Role Title', type: 'string', required: true, aliases: ['title', 'role', 'position'], description: 'Offer role' },
    { key: 'locationCity', label: 'Location', type: 'string', required: false, aliases: ['city', 'location', 'hub'], description: 'City for COLA index' },
    { key: 'baseSalary', label: 'Base Salary', type: 'number', required: true, aliases: ['base', 'salary', 'annual_base'], description: 'Annual base pay' },
    { key: 'annualBonusTarget', label: 'Annual Bonus', type: 'number', required: false, aliases: ['bonus', 'target_bonus'], description: 'Target annual bonus' },
    { key: 'equityGrantTotal', label: 'Total Equity', type: 'number', required: false, aliases: ['equity', 'rsu', 'stock'], description: '4-year equity grant value' },
    { key: 'signOnBonus', label: 'Sign-On Bonus', type: 'number', required: false, aliases: ['sign_on', 'signing_bonus'], description: 'One-time sign-on' },
    { key: 'currency', label: 'Currency', type: 'string', required: false, aliases: ['curr', 'ccy'], description: 'ISO 4217 currency code' },
  ],
};

export interface CsvParseResult {
  delimiter: string;
  headers: string[];
  rows: Array<{ rowNumber: number; cells: string[]; record: Record<string, string> }>;
  raggedRowNumbers: number[];
}

export function detectCsvDelimiter(rawText: string): string {
  const sampleLines = rawText.replace(/^\uFEFF/, '').split(/\r?\n/).slice(0, 6).filter((l) => l.trim().length > 0);
  const candidates = [',', '\t', ';', '|'];
  let best = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => line.split(delim).length - 1);
    const minCount = counts.length > 0 ? Math.min(...counts) : 0;
    const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
    if (minCount > 0) {
      const consistencyPenalty = maxCount - minCount;
      const score = minCount * 10 - consistencyPenalty * 3;
      if (score > bestScore) {
        bestScore = score;
        best = delim;
      }
    }
  }
  return best;
}

export function parseRfc4180Csv(rawText: string, explicitDelimiter?: string): CsvParseResult {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { delimiter: explicitDelimiter ?? ',', headers: [], rows: [], raggedRowNumbers: [] };
  }

  const delimiter = explicitDelimiter ?? detectCsvDelimiter(cleaned);
  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]!;
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      matrix.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell.trim());
      matrix.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c.length > 0)) {
    matrix.push(currentRow);
  }

  const rawHeaders = matrix[0] ?? [];
  const headers = rawHeaders.map((h, idx) => (h.length > 0 ? h : `column_${idx + 1}`));
  const raggedRowNumbers: number[] = [];
  const rows: CsvParseResult['rows'] = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const cells = matrix[r] ?? [];
    if (cells.every((c) => c.length === 0)) continue;
    if (cells.length !== headers.length) {
      raggedRowNumbers.push(r + 1);
    }
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      const header = headers[c] ?? `column_${c + 1}`;
      record[header] = cells[c] ?? '';
    }
    rows.push({ rowNumber: r + 1, cells, record });
  }

  return { delimiter, headers, rows, raggedRowNumbers };
}

export function normalizeHeaderToken(header: string): string {
  return header
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function suggestColumnMapping(
  headers: readonly string[],
  targetEntity: ImportTargetEntity
): Array<{ sourceHeader: string; targetField: string; confidence: number; matchReason: string }> {
  const schema = IMPORT_ENTITY_SCHEMAS[targetEntity];
  const usedTargets = new Set<string>();

  return headers.map((header) => {
    const norm = normalizeHeaderToken(header);
    let bestField = '(ignore)';
    let bestScore = 0;
    let reason = 'unmapped';

    for (const field of schema) {
      if (usedTargets.has(field.key)) continue;
      const keyNorm = normalizeHeaderToken(field.key);
      if (norm === keyNorm) {
        bestField = field.key;
        bestScore = 1.0;
        reason = 'exact_key';
        break;
      }
      if (field.aliases.some((alias) => normalizeHeaderToken(alias) === norm)) {
        bestField = field.key;
        bestScore = 0.94;
        reason = 'alias_match';
        break;
      }
      const labelNorm = normalizeHeaderToken(field.label);
      if (norm === labelNorm) {
        bestField = field.key;
        bestScore = 0.9;
        reason = 'label_match';
        break;
      }
      const normTokens = new Set(norm.split('_').filter(Boolean));
      const aliasTokens = new Set(
        [keyNorm, labelNorm, ...field.aliases].flatMap((a) => normalizeHeaderToken(a).split('_').filter(Boolean))
      );
      let overlap = 0;
      for (const tok of normTokens) {
        if (aliasTokens.has(tok)) overlap += 1;
      }
      const jaccard = normTokens.size > 0 ? overlap / (normTokens.size + aliasTokens.size - overlap) : 0;
      if (jaccard > bestScore && jaccard >= 0.35) {
        bestField = field.key;
        bestScore = Math.round(jaccard * 100) / 100;
        reason = 'token_similarity';
      }
    }

    if (bestField !== '(ignore)') {
      usedTargets.add(bestField);
    }

    return {
      sourceHeader: header,
      targetField: bestField,
      confidence: bestScore,
      matchReason: reason,
    };
  });
}

export function parseFlexibleMoneyValue(raw: string): number | null {
  const cleaned = raw.trim().replace(/[,$\s€£₹]/g, '').toLowerCase();
  if (!cleaned) return null;
  const kMatch = /^(-?\d+(?:\.\d+)?)k$/.exec(cleaned);
  if (kMatch) {
    return Math.round(Number(kMatch[1]) * 1000);
  }
  const mMatch = /^(-?\d+(?:\.\d+)?)m$/.exec(cleaned);
  if (mMatch) {
    return Math.round(Number(mMatch[1]) * 1_000_000);
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : null;
}

export function parseFlexibleDateIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(trimmed);
  if (slashMatch) {
    const month = Number(slashMatch[1]);
    const day = Number(slashMatch[2]);
    let year = Number(slashMatch[3]);
    if (year < 100) year += 2000;
    const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function buildSampleCsvTemplate(targetEntity: ImportTargetEntity): string {
  const fields = IMPORT_ENTITY_SCHEMAS[targetEntity];
  const header = fields.map((f) => f.label).join(',');
  const sampleRowByEntity: Record<ImportTargetEntity, string> = {
    applications: 'Stripe,Senior Backend Engineer,interviewing,San Francisco,hybrid,high,210000,2026-11-18,https://stripe.com/jobs/101,referral,"distributed,fintech"',
    jobs: 'Linear,Staff Frontend Engineer,Remote,remote,full_time,staff,215000,255000,https://linear.app/careers,Build high-frequency sync engine',
    recruiter_contacts: 'Maya Lin,Databricks,maya.lin@databricks.com,+1-415-555-0192,Staff Technical Recruiter,https://linkedin.com/in/mayalin,strong,Met at infra meetup',
    interviews: 'Anthropic,ML Systems Engineer,Architecture Deep Dive,system_design,2026-12-10T17:00:00Z,https://meet.google.com/abc-defg-hij',
    salary_offers: 'Figma,Senior Product Engineer,San Francisco,205000,20500,320000,35000,USD',
  };
  return `${header}\n${sampleRowByEntity[targetEntity]}`;
}
