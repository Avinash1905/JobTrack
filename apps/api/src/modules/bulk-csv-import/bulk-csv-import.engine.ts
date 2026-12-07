import type { ImportEntity, TransformRuleInput } from './bulk-csv-import.types.js';

export interface SchemaFieldRule {
  key: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'url' | 'email' | 'enum' | 'tags';
  required: boolean;
  enumValues?: readonly string[];
  aliases: readonly string[];
}

export const ENTITY_FIELD_RULES: Record<ImportEntity, readonly SchemaFieldRule[]> = {
  applications: [
    { key: 'companyName', label: 'Company Name', type: 'string', required: true, aliases: ['company', 'employer', 'org', 'organization', 'company_name'] },
    { key: 'jobTitle', label: 'Job Title', type: 'string', required: true, aliases: ['title', 'role', 'position', 'job_title', 'role_title'] },
    { key: 'status', label: 'Pipeline Status', type: 'enum', required: false, enumValues: ['saved', 'preparing', 'applied', 'screening', 'assessment', 'interviewing', 'final_round', 'offer_received', 'offer_accepted', 'rejected', 'withdrawn'], aliases: ['stage', 'current_stage', 'state', 'application_status'] },
    { key: 'location', label: 'Location', type: 'string', required: false, aliases: ['city', 'office', 'geo', 'work_location'] },
    { key: 'workMode', label: 'Work Mode', type: 'enum', required: false, enumValues: ['remote', 'hybrid', 'onsite'], aliases: ['work_mode', 'remote_type', 'arrangement'] },
    { key: 'priority', label: 'Priority', type: 'enum', required: false, enumValues: ['low', 'medium', 'high', 'urgent'], aliases: ['urgency', 'tier', 'rank'] },
    { key: 'expectedSalary', label: 'Expected Salary', type: 'number', required: false, aliases: ['salary', 'comp', 'target_comp', 'compensation', 'pay'] },
    { key: 'appliedAt', label: 'Applied Date', type: 'date', required: false, aliases: ['applied_date', 'date_applied', 'submitted_at', 'date'] },
    { key: 'jobUrl', label: 'Posting URL', type: 'url', required: false, aliases: ['url', 'link', 'posting_link', 'job_link'] },
    { key: 'source', label: 'Source', type: 'string', required: false, aliases: ['channel', 'origin', 'board', 'referral'] },
    { key: 'tags', label: 'Tags', type: 'tags', required: false, aliases: ['labels', 'keywords', 'categories'] },
  ],
  jobs: [
    { key: 'companyName', label: 'Company Name', type: 'string', required: true, aliases: ['company', 'employer', 'org'] },
    { key: 'title', label: 'Job Title', type: 'string', required: true, aliases: ['job_title', 'role', 'position'] },
    { key: 'location', label: 'Location', type: 'string', required: true, aliases: ['city', 'region', 'office'] },
    { key: 'workMode', label: 'Work Mode', type: 'enum', required: false, enumValues: ['remote', 'hybrid', 'onsite'], aliases: ['work_mode', 'remote'] },
    { key: 'employmentType', label: 'Employment Type', type: 'enum', required: false, enumValues: ['full_time', 'part_time', 'internship', 'contract', 'freelance'], aliases: ['type', 'employment_type', 'contract_type'] },
    { key: 'experienceLevel', label: 'Seniority', type: 'enum', required: false, enumValues: ['intern', 'entry', 'associate', 'mid', 'senior', 'staff', 'principal', 'executive'], aliases: ['level', 'seniority', 'experience'] },
    { key: 'salaryMin', label: 'Salary Min', type: 'number', required: false, aliases: ['min_salary', 'comp_min', 'base_min'] },
    { key: 'salaryMax', label: 'Salary Max', type: 'number', required: false, aliases: ['max_salary', 'comp_max', 'base_max'] },
    { key: 'applyUrl', label: 'Apply URL', type: 'url', required: false, aliases: ['url', 'apply_link', 'link'] },
    { key: 'description', label: 'Description', type: 'string', required: false, aliases: ['summary', 'jd', 'details'] },
  ],
  recruiter_contacts: [
    { key: 'fullName', label: 'Full Name', type: 'string', required: true, aliases: ['name', 'recruiter_name', 'contact_name'] },
    { key: 'companyName', label: 'Company', type: 'string', required: true, aliases: ['company', 'employer', 'agency'] },
    { key: 'email', label: 'Email', type: 'email', required: false, aliases: ['email_address', 'mail', 'work_email'] },
    { key: 'phone', label: 'Phone', type: 'string', required: false, aliases: ['phone_number', 'mobile', 'tel'] },
    { key: 'title', label: 'Title', type: 'string', required: false, aliases: ['role', 'job_title', 'headline'] },
    { key: 'linkedinUrl', label: 'LinkedIn URL', type: 'url', required: false, aliases: ['linkedin', 'profile_url', 'social_url'] },
    { key: 'relationshipStrength', label: 'Relationship', type: 'enum', required: false, enumValues: ['cold', 'warm', 'strong'], aliases: ['strength', 'warmth', 'tier'] },
    { key: 'notes', label: 'Notes', type: 'string', required: false, aliases: ['context', 'comments', 'summary'] },
  ],
  interviews: [
    { key: 'companyName', label: 'Company', type: 'string', required: true, aliases: ['company', 'employer'] },
    { key: 'roleTitle', label: 'Role Title', type: 'string', required: true, aliases: ['role', 'position', 'title'] },
    { key: 'roundName', label: 'Round Name', type: 'string', required: true, aliases: ['round', 'stage', 'step'] },
    { key: 'interviewType', label: 'Interview Type', type: 'enum', required: false, enumValues: ['recruiter_screen', 'technical_phone', 'coding_challenge', 'system_design', 'behavioral', 'hiring_manager', 'panel', 'hr_final'], aliases: ['type', 'format'] },
    { key: 'scheduledStart', label: 'Start Time', type: 'date', required: true, aliases: ['start', 'date', 'scheduled_at', 'time'] },
    { key: 'locationOrLink', label: 'Meeting Link', type: 'string', required: false, aliases: ['link', 'zoom', 'meet_url', 'location'] },
  ],
  salary_offers: [
    { key: 'companyName', label: 'Company', type: 'string', required: true, aliases: ['company', 'employer'] },
    { key: 'roleTitle', label: 'Role Title', type: 'string', required: true, aliases: ['title', 'role', 'position'] },
    { key: 'locationCity', label: 'Location', type: 'string', required: false, aliases: ['city', 'location', 'hub'] },
    { key: 'baseSalary', label: 'Base Salary', type: 'number', required: true, aliases: ['base', 'salary', 'annual_base'] },
    { key: 'annualBonusTarget', label: 'Annual Bonus', type: 'number', required: false, aliases: ['bonus', 'target_bonus'] },
    { key: 'equityGrantTotal', label: 'Total Equity', type: 'number', required: false, aliases: ['equity', 'rsu', 'stock'] },
    { key: 'signOnBonus', label: 'Sign-On Bonus', type: 'number', required: false, aliases: ['sign_on', 'signing_bonus'] },
    { key: 'currency', label: 'Currency', type: 'string', required: false, aliases: ['curr', 'ccy'] },
  ],
};

export interface ParsedCsvData {
  delimiter: string;
  headers: string[];
  rows: Array<{ rowNumber: number; record: Record<string, string> }>;
  raggedRowNumbers: number[];
}

export function detectDelimiter(rawCsv: string): string {
  const sample = rawCsv.replace(/^\uFEFF/, '').split(/\r?\n/).slice(0, 6).filter((l) => l.trim().length > 0);
  const candidates = [',', '\t', ';', '|'];
  let best = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sample.map((line) => line.split(delim).length - 1);
    const minC = counts.length > 0 ? Math.min(...counts) : 0;
    const maxC = counts.length > 0 ? Math.max(...counts) : 0;
    if (minC > 0) {
      const score = minC * 10 - (maxC - minC) * 3;
      if (score > bestScore) {
        bestScore = score;
        best = delim;
      }
    }
  }
  return best;
}

export function parseCsvDocument(rawCsv: string, explicitDelimiter?: string): ParsedCsvData {
  const text = rawCsv.replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { delimiter: explicitDelimiter ?? ',', headers: [], rows: [], raggedRowNumbers: [] };
  }

  const delimiter = explicitDelimiter && explicitDelimiter.length > 0 ? explicitDelimiter : detectDelimiter(text);
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    matrix.push(row);
  }

  const headerRow = matrix[0] ?? [];
  const headers = headerRow.map((h, i) => (h.length > 0 ? h : `column_${i + 1}`));
  const raggedRowNumbers: number[] = [];
  const rows: ParsedCsvData['rows'] = [];

  for (let idx = 1; idx < matrix.length; idx += 1) {
    const cells = matrix[idx] ?? [];
    if (cells.every((c) => c.length === 0)) continue;
    if (cells.length !== headers.length) {
      raggedRowNumbers.push(idx + 1);
    }
    const record: Record<string, string> = {};
    for (let col = 0; col < headers.length; col += 1) {
      const h = headers[col] ?? `column_${col + 1}`;
      record[h] = cells[col] ?? '';
    }
    rows.push({ rowNumber: idx + 1, record });
  }

  return { delimiter, headers, rows, raggedRowNumbers };
}

function normalizeToken(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function autoMapHeaders(
  headers: readonly string[],
  targetEntity: ImportEntity
): {
  mapping: Record<string, string>;
  suggestions: Array<{ sourceHeader: string; targetField: string; confidence: number; reason: string }>;
} {
  const schema = ENTITY_FIELD_RULES[targetEntity];
  const used = new Set<string>();
  const mapping: Record<string, string> = {};
  const suggestions: Array<{ sourceHeader: string; targetField: string; confidence: number; reason: string }> = [];

  for (const header of headers) {
    const norm = normalizeToken(header);
    let bestField = '(ignore)';
    let bestConf = 0;
    let reason = 'unmapped';

    for (const rule of schema) {
      if (used.has(rule.key)) continue;
      const keyNorm = normalizeToken(rule.key);
      const labelNorm = normalizeToken(rule.label);
      if (norm === keyNorm) {
        bestField = rule.key;
        bestConf = 1.0;
        reason = 'exact_key';
        break;
      }
      if (rule.aliases.some((a) => normalizeToken(a) === norm)) {
        bestField = rule.key;
        bestConf = 0.94;
        reason = 'alias';
        break;
      }
      if (norm === labelNorm) {
        bestField = rule.key;
        bestConf = 0.9;
        reason = 'label';
        break;
      }

      const hTokens = new Set(norm.split('_').filter(Boolean));
      const tTokens = new Set(
        [keyNorm, labelNorm, ...rule.aliases].flatMap((a) => normalizeToken(a).split('_').filter(Boolean))
      );
      let common = 0;
      for (const tok of hTokens) {
        if (tTokens.has(tok)) common += 1;
      }
      const jaccard = hTokens.size > 0 ? common / (hTokens.size + tTokens.size - common) : 0;
      if (jaccard > bestConf && jaccard >= 0.35) {
        bestField = rule.key;
        bestConf = Math.round(jaccard * 100) / 100;
        reason = 'token_similarity';
      }
    }

    mapping[header] = bestField;
    if (bestField !== '(ignore)') {
      used.add(bestField);
    }
    suggestions.push({ sourceHeader: header, targetField: bestField, confidence: bestConf, reason });
  }

  return { mapping, suggestions };
}

function applyTransformRule(value: string, rule: TransformRuleInput): string {
  switch (rule.operation) {
    case 'trim':
      return value.trim();
    case 'uppercase':
      return value.toUpperCase();
    case 'lowercase':
      return value.toLowerCase();
    case 'titlecase':
      return value
        .toLowerCase()
        .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    case 'default_if_empty':
      return value.trim() === '' ? (rule.argument ?? '') : value;
    case 'strip_currency':
      return value.replace(/[,$\s€£₹]/g, '');
    case 'normalize_date': {
      const parsed = parseFlexibleDate(value);
      return parsed ?? value;
    }
    case 'split_tags':
      return value
        .split(/[;|,]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .join(',');
    default:
      return value;
  }
}

export function parseMoneyAmount(raw: string): number | null {
  const cleaned = raw.trim().replace(/[,$\s€£₹]/g, '').toLowerCase();
  if (!cleaned) return null;
  const k = /^(-?\d+(?:\.\d+)?)k$/.exec(cleaned);
  if (k) return Math.round(Number(k[1]) * 1000);
  const m = /^(-?\d+(?:\.\d+)?)m$/.exec(cleaned);
  if (m) return Math.round(Number(m[1]) * 1_000_000);
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export function parseFlexibleDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(trimmed);
  if (slash) {
    const m = Number(slash[1]);
    const day = Number(slash[2]);
    let yr = Number(slash[3]);
    if (yr < 100) yr += 2000;
    const d = new Date(Date.UTC(yr, m - 1, day, 12, 0, 0));
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function jaroWinklerSimilarity(a: string, b: string): number {
  const s1 = a.trim().toLowerCase();
  const s2 = b.trim().toLowerCase();
  if (s1 === s2) return 1.0;
  if (!s1.length || !s2.length) return 0.0;

  const matchDistance = Math.max(0, Math.floor(Math.max(s1.length, s2.length) / 2) - 1);
  const s1Matches = new Array<boolean>(s1.length).fill(false);
  const s2Matches = new Array<boolean>(s2.length).fill(false);

  let matches = 0;
  for (let i = 0; i < s1.length; i += 1) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, s2.length);
    for (let j = start; j < end; j += 1) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = true;
      s2Matches[j] = true;
      matches += 1;
      break;
    }
  }
  if (matches === 0) return 0.0;

  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < s1.length; i += 1) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k += 1;
    if (s1[i] !== s2[k]) transpositions += 1;
    k += 1;
  }

  const m = matches;
  const jaro = (m / s1.length + m / s2.length + (m - transpositions / 2) / m) / 3;
  let prefix = 0;
  for (let i = 0; i < Math.min(4, s1.length, s2.length); i += 1) {
    if (s1[i] === s2[i]) prefix += 1;
    else break;
  }
  return Math.round((jaro + prefix * 0.1 * (1 - jaro)) * 1000) / 1000;
}

export function computeEntityFingerprint(targetEntity: ImportEntity, data: Record<string, unknown>): string {
  const str = (key: string) => String(data[key] ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  switch (targetEntity) {
    case 'applications':
      return `app::${str('companyName')}::${str('jobTitle')}`;
    case 'jobs':
      return `job::${str('companyName')}::${str('title')}::${str('location')}`;
    case 'recruiter_contacts':
      return `rec::${str('email') || str('fullName')}::${str('companyName')}`;
    case 'interviews':
      return `int::${str('companyName')}::${str('roleTitle')}::${str('roundName')}`;
    case 'salary_offers':
      return `sal::${str('companyName')}::${str('roleTitle')}`;
    default:
      return JSON.stringify(data);
  }
}

export function normalizeAndValidateRow(input: {
  targetEntity: ImportEntity;
  rawRecord: Record<string, string>;
  columnMapping: Record<string, string>;
  transformRules: readonly TransformRuleInput[];
}): {
  normalizedData: Record<string, unknown>;
  errors: Array<{ field: string; code: string; message: string }>;
  warnings: Array<{ field: string; message: string }>;
  fingerprint: string;
} {
  const schema = ENTITY_FIELD_RULES[input.targetEntity];
  const ruleMap = new Map(schema.map((r) => [r.key, r]));
  const rawMapped: Record<string, string> = {};

  for (const [sourceHeader, targetField] of Object.entries(input.columnMapping)) {
    if (!targetField || targetField === '(ignore)') continue;
    const val = input.rawRecord[sourceHeader] ?? '';
    rawMapped[targetField] = val;
  }

  for (const tr of input.transformRules) {
    if (tr.field in rawMapped) {
      rawMapped[tr.field] = applyTransformRule(rawMapped[tr.field] ?? '', tr);
    }
  }

  const normalizedData: Record<string, unknown> = {};
  const errors: Array<{ field: string; code: string; message: string }> = [];
  const warnings: Array<{ field: string; message: string }> = [];

  for (const fieldRule of schema) {
    const rawVal = (rawMapped[fieldRule.key] ?? '').trim();
    if (fieldRule.required && !rawVal) {
      errors.push({
        field: fieldRule.key,
        code: 'REQUIRED_MISSING',
        message: `Required field '${fieldRule.label}' is empty`,
      });
      continue;
    }
    if (!rawVal) continue;

    switch (fieldRule.type) {
      case 'string':
        normalizedData[fieldRule.key] = rawVal;
        break;
      case 'number': {
        const num = parseMoneyAmount(rawVal);
        if (num === null || num < 0) {
          errors.push({
            field: fieldRule.key,
            code: 'INVALID_NUMBER',
            message: `Invalid numeric value '${rawVal}' for ${fieldRule.label}`,
          });
        } else {
          normalizedData[fieldRule.key] = num;
        }
        break;
      }
      case 'date': {
        const iso = parseFlexibleDate(rawVal);
        if (!iso) {
          errors.push({
            field: fieldRule.key,
            code: 'INVALID_DATE',
            message: `Unparseable date '${rawVal}' for ${fieldRule.label}`,
          });
        } else {
          normalizedData[fieldRule.key] = iso;
        }
        break;
      }
      case 'url': {
        const candidate = /^https?:\/\//i.test(rawVal) ? rawVal : `https://${rawVal}`;
        try {
          new URL(candidate);
          normalizedData[fieldRule.key] = candidate;
        } catch {
          warnings.push({
            field: fieldRule.key,
            message: `Malformed URL '${rawVal}' stored as text`,
          });
          normalizedData[fieldRule.key] = rawVal;
        }
        break;
      }
      case 'email': {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawVal)) {
          errors.push({
            field: fieldRule.key,
            code: 'INVALID_EMAIL',
            message: `Invalid email address '${rawVal}'`,
          });
        } else {
          normalizedData[fieldRule.key] = rawVal.toLowerCase();
        }
        break;
      }
      case 'enum': {
        const canon = rawVal.toLowerCase().replace(/[\s-]+/g, '_');
        const allowed = fieldRule.enumValues ?? [];
        if (allowed.includes(canon)) {
          normalizedData[fieldRule.key] = canon;
        } else {
          const fallback = allowed[0] ?? canon;
          warnings.push({
            field: fieldRule.key,
            message: `Unrecognized enum '${rawVal}' defaulted to '${fallback}'`,
          });
          normalizedData[fieldRule.key] = fallback;
        }
        break;
      }
      case 'tags': {
        normalizedData[fieldRule.key] = rawVal
          .split(/[;|,]/)
          .map((t) => t.trim())
          .filter(Boolean);
        break;
      }
    }
  }

  for (const [k, v] of Object.entries(rawMapped)) {
    if (!ruleMap.has(k) && v.trim() !== '') {
      normalizedData[k] = v.trim();
    }
  }

  const fingerprint = computeEntityFingerprint(input.targetEntity, normalizedData);
  return { normalizedData, errors, warnings, fingerprint };
}

export function buildErrorExportCsv(
  rows: ReadonlyArray<{
    rowNumber: number;
    validationStatus: string;
    errors: ReadonlyArray<{ field: string; message: string }>;
    rawData: Record<string, string>;
  }>
): string {
  const headers = ['row_number', 'validation_status', 'error_messages', 'raw_json'];
  const esc = (v: string | number) => {
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = rows.map((r) =>
    [
      r.rowNumber,
      r.validationStatus,
      r.errors.map((e) => `${e.field}: ${e.message}`).join(' | '),
      JSON.stringify(r.rawData),
    ]
      .map(esc)
      .join(',')
  );
  return [headers.join(','), ...lines].join('\n');
}
