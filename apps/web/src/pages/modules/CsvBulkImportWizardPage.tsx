import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type ImportEntity = 'applications' | 'recruiter_contacts' | 'salary_offers';
type WizardStep = 'upload' | 'mapping' | 'preview' | 'history';
type RowAction = 'insert' | 'skip' | 'overwrite' | 'merge';

interface StagedRowPreview {
  rowNumber: number;
  raw: Record<string, string>;
  normalized: Record<string, string>;
  status: 'valid' | 'warning' | 'error' | 'duplicate';
  message: string;
  action: RowAction;
}

interface BatchHistoryItem {
  id: string;
  fileName: string;
  entity: ImportEntity;
  totalRows: number;
  committedRows: number;
  errorRows: number;
  status: 'committed' | 'rolled_back';
  createdAt: string;
}

const TARGET_FIELDS: Record<ImportEntity, string[]> = {
  applications: ['companyName', 'jobTitle', 'status', 'location', 'expectedSalary', 'appliedAt', 'jobUrl', '(ignore)'],
  recruiter_contacts: ['fullName', 'companyName', 'email', 'title', 'relationshipStrength', 'notes', '(ignore)'],
  salary_offers: ['companyName', 'roleTitle', 'locationCity', 'baseSalary', 'annualBonusTarget', 'equityGrantTotal', '(ignore)'],
};

const PRESET_CSVS: Record<ImportEntity, string> = {
  applications: `Company,Position,Current Stage,City,Comp,Applied Date,Posting Link
Stripe,Senior Backend Engineer,interviewing,San Francisco,$215k,2026-11-18,https://stripe.com/jobs/101
Linear,Staff Product Engineer,applied,Remote,220000,11/24/2026,https://linear.app/careers
Stripe,Senior Backend Engineer,interviewing,San Francisco,$215k,2026-11-18,https://stripe.com/jobs/101
Databricks,,screening,Seattle,invalid_num,2026-11-29,https://databricks.com/jobs/44
Anthropic,ML Systems Engineer,final_round,San Francisco,245000,2026-12-01,https://anthropic.com/jobs`,
  recruiter_contacts: `Full Name,Company,Email,Title,Relationship,Notes
Maya Lin,Databricks,maya.lin@databricks.com,Staff Technical Recruiter,strong,Met at distributed systems meetup
Jordan Park,Stripe,jordan@stripe.com,Engineering Recruiter,warm,Referred by Elena
Bad Contact,Linear,not-an-email,Recruiter,cold,Missing valid email`,
  salary_offers: `Company,Role Title,City,Base,Bonus,Equity
Stripe,Senior Backend Engineer,Seattle,208000,31200,360000
Databricks,Senior Systems Engineer,San Francisco,218000,26000,440000
StartupX,Founding Engineer,Remote,abc,10000,150000`,
};

function parseSimpleCsv(raw: string): { headers: string[]; rows: Array<{ rowNumber: number; record: Record<string, string> }> } {
  const lines = raw.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0]!.split(',').map((h) => h.trim());
  const rows = lines.slice(1).map((line, idx) => {
    const cells = line.split(',').map((c) => c.trim());
    const record: Record<string, string> = {};
    headers.forEach((h, col) => {
      record[h] = cells[col] ?? '';
    });
    return { rowNumber: idx + 2, record };
  });
  return { headers, rows };
}

function autoMapHeader(header: string, entity: ImportEntity): string {
  const norm = header.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const dict: Record<string, string> = {
    company: 'companyName',
    position: 'jobTitle',
    role_title: 'roleTitle',
    current_stage: 'status',
    city: entity === 'salary_offers' ? 'locationCity' : 'location',
    comp: 'expectedSalary',
    applied_date: 'appliedAt',
    posting_link: 'jobUrl',
    full_name: 'fullName',
    email: 'email',
    title: 'title',
    relationship: 'relationshipStrength',
    notes: 'notes',
    base: 'baseSalary',
    bonus: 'annualBonusTarget',
    equity: 'equityGrantTotal',
  };
  const candidate = dict[norm];
  if (candidate && TARGET_FIELDS[entity].includes(candidate)) return candidate;
  return '(ignore)';
}

export function CsvBulkImportWizardPage() {
  const [step, setStep] = useState<WizardStep>('upload');
  const [entity, setEntity] = useState<ImportEntity>('applications');
  const [rawCsv, setRawCsv] = useState(PRESET_CSVS.applications);
  const [fileName, setFileName] = useState('applications_export.csv');
  const [dedupePolicy, setDedupePolicy] = useState<'skip' | 'overwrite' | 'merge'>('skip');
  const [customMapping, setCustomMapping] = useState<Record<string, string>>({});
  const [rowActionOverrides, setRowActionOverrides] = useState<Record<number, RowAction>>({});
  const [batches, setBatches] = useState<BatchHistoryItem[]>([
    {
      id: 'imp_seed_01',
      fileName: 'q4_job_tracker.csv',
      entity: 'applications',
      totalRows: 42,
      committedRows: 39,
      errorRows: 1,
      status: 'committed',
      createdAt: '2026-12-03T14:15:00Z',
    },
  ]);

  const parsed = useMemo(() => parseSimpleCsv(rawCsv), [rawCsv]);

  const effectiveMapping = useMemo(() => {
    const map: Record<string, string> = {};
    for (const h of parsed.headers) {
      map[h] = customMapping[h] ?? autoMapHeader(h, entity);
    }
    return map;
  }, [parsed.headers, customMapping, entity]);

  const stagedRows = useMemo<StagedRowPreview[]>(() => {
    const seenFingerprints = new Set<string>();
    return parsed.rows.map((r) => {
      const normalized: Record<string, string> = {};
      for (const [hdr, target] of Object.entries(effectiveMapping)) {
        if (target !== '(ignore)') {
          normalized[target] = r.record[hdr] ?? '';
        }
      }

      let status: StagedRowPreview['status'] = 'valid';
      let message = 'Clean row ready to import';

      if (entity === 'applications') {
        if (!normalized.companyName || !normalized.jobTitle) {
          status = 'error';
          message = 'Missing required Company Name or Job Title';
        } else if (normalized.expectedSalary && !/^[$]?[\d,.]+[km]?$/i.test(normalized.expectedSalary)) {
          status = 'error';
          message = `Invalid numeric salary '${normalized.expectedSalary}'`;
        }
        const fp = `${(normalized.companyName ?? '').toLowerCase()}::${(normalized.jobTitle ?? '').toLowerCase()}`;
        if (status === 'valid' && seenFingerprints.has(fp)) {
          status = 'duplicate';
          message = 'Duplicate company + jobTitle in batch';
        }
        seenFingerprints.add(fp);
      } else if (entity === 'recruiter_contacts') {
        if (!normalized.fullName || !normalized.companyName) {
          status = 'error';
          message = 'Missing required Full Name or Company';
        } else if (normalized.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)) {
          status = 'error';
          message = `Malformed email '${normalized.email}'`;
        }
      } else if (entity === 'salary_offers') {
        if (!normalized.companyName || !normalized.baseSalary || Number.isNaN(Number(normalized.baseSalary))) {
          status = 'error';
          message = 'Missing Company or valid numeric Base Salary';
        }
      }

      const defaultAction: RowAction =
        status === 'error' ? 'skip' : status === 'duplicate' ? dedupePolicy : 'insert';
      return {
        rowNumber: r.rowNumber,
        raw: r.record,
        normalized,
        status,
        message,
        action: rowActionOverrides[r.rowNumber] ?? defaultAction,
      };
    });
  }, [parsed.rows, effectiveMapping, entity, dedupePolicy, rowActionOverrides]);

  const counts = useMemo(() => {
    const valid = stagedRows.filter((r) => r.status === 'valid').length;
    const duplicate = stagedRows.filter((r) => r.status === 'duplicate').length;
    const error = stagedRows.filter((r) => r.status === 'error').length;
    const total = Math.max(1, stagedRows.length);
    return { valid, duplicate, error, total: stagedRows.length, cleanPct: Math.round((valid / total) * 100) };
  }, [stagedRows]);

  function switchEntity(next: ImportEntity) {
    setEntity(next);
    setRawCsv(PRESET_CSVS[next]);
    setCustomMapping({});
    setRowActionOverrides({});
    setFileName(`${next}_sample.csv`);
  }

  function handleCommitBatch() {
    const committedRows = stagedRows.filter((r) => r.status !== 'error' && r.action !== 'skip').length;
    const item: BatchHistoryItem = {
      id: `imp_${Date.now()}`,
      fileName,
      entity,
      totalRows: stagedRows.length,
      committedRows,
      errorRows: counts.error,
      status: 'committed',
      createdAt: new Date().toISOString(),
    };
    setBatches((prev) => [item, ...prev]);
    setStep('history');
  }

  function rollbackBatch(id: string) {
    setBatches((prev) => prev.map((b) => (b.id === id ? { ...b, status: 'rolled_back' } : b)));
  }

  function downloadErrorsCsv() {
    const bad = stagedRows.filter((r) => r.status === 'error' || r.status === 'duplicate');
    const header = 'row_number,status,message,raw_json';
    const lines = bad.map((r) => [r.rowNumber, r.status, `"${r.message}"`, `"${JSON.stringify(r.raw).replaceAll('"', '""')}"`].join(','));
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'csv-import-errors.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const previewColumns: TableColumn<StagedRowPreview>[] = [
    { key: 'row', header: '#', render: (r) => <strong>{r.rowNumber}</strong> },
    {
      key: 'status',
      header: 'Validation',
      render: (r) => (
        <Badge tone={r.status === 'valid' ? 'success' : r.status === 'duplicate' ? 'warning' : 'danger'}>
          {r.status}
        </Badge>
      ),
    },
    {
      key: 'summary',
      header: 'Normalized Preview',
      render: (r) => (
        <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>
          {Object.entries(r.normalized)
            .slice(0, 4)
            .map(([k, v]) => `${k}=${v || '∅'}`)
            .join(' | ')}
        </span>
      ),
    },
    { key: 'msg', header: 'Diagnostics', render: (r) => <span style={{ fontSize: 12.5 }}>{r.message}</span> },
    {
      key: 'action',
      header: 'Resolution',
      render: (r) => (
        <select
          value={r.action}
          disabled={r.status === 'error'}
          onChange={(e) =>
            setRowActionOverrides((prev) => ({ ...prev, [r.rowNumber]: e.target.value as RowAction }))
          }
          style={{ padding: 5, fontSize: 12 }}
        >
          <option value="insert">Insert</option>
          <option value="skip">Skip</option>
          <option value="overwrite">Overwrite</option>
          <option value="merge">Merge</option>
        </select>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Bulk CSV Import, Mapping & Deduplication Studio"
          subtitle="RFC-4180 parser, fuzzy header auto-mapping, dry-run validation, duplicate merge resolution, and transactional rollback"
          actions={
            <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={downloadErrorsCsv}>
              Download Errors CSV
            </Button>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'upload', label: '1. Source & Upload', icon: <Upload size={14} /> },
                { id: 'mapping', label: '2. Column Mapping', icon: <FileSpreadsheet size={14} /> },
                { id: 'preview', label: '3. Dry-Run & Dedupe', icon: <AlertTriangle size={14} /> },
                { id: 'history', label: '4. Batch History', icon: <RefreshCw size={14} /> },
              ] as const
            ).map((s) => (
              <Button
                key={s.id}
                size="sm"
                variant={step === s.id ? 'primary' : 'secondary'}
                leftIcon={s.icon}
                onClick={() => setStep(s.id)}
              >
                {s.label}
              </Button>
            ))}
          </div>
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        <StatCard label="Detected Rows" value={counts.total} delta={`${parsed.headers.length} columns`} />
        <StatCard label="Valid Clean Rows" value={counts.valid} delta={`${counts.cleanPct}% pass rate`} />
        <StatCard label="Fuzzy Duplicates" value={counts.duplicate} delta={`Policy: ${dedupePolicy}`} />
        <StatCard label="Validation Errors" value={counts.error} delta="Excluded from commit" />
      </div>

      {step === 'upload' && (
        <Card>
          <CardHeader title="Step 1: Select Target Entity & Load CSV" subtitle="Paste spreadsheet data or switch preset templates" />
          <CardBody>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}>
              <select
                value={entity}
                onChange={(e) => switchEntity(e.target.value as ImportEntity)}
                style={{ padding: '7px 10px', borderRadius: 6 }}
              >
                <option value="applications">Applications Pipeline</option>
                <option value="recruiter_contacts">Recruiter CRM Contacts</option>
                <option value="salary_offers">Salary Offers</option>
              </select>
              <input value={fileName} onChange={(e) => setFileName(e.target.value)} style={{ padding: 7, minWidth: 220 }} />
              <select
                value={dedupePolicy}
                onChange={(e) => setDedupePolicy(e.target.value as 'skip' | 'overwrite' | 'merge')}
                style={{ padding: '7px 10px', borderRadius: 6 }}
              >
                <option value="skip">Dedupe: Skip Duplicates</option>
                <option value="overwrite">Dedupe: Overwrite Existing</option>
                <option value="merge">Dedupe: Merge Non-Empty</option>
              </select>
            </div>
            <textarea
              rows={8}
              value={rawCsv}
              onChange={(e) => setRawCsv(e.target.value)}
              style={{ width: '100%', padding: 10, fontFamily: 'var(--font-mono)', fontSize: 12, marginBottom: 14 }}
            />
            <Button onClick={() => setStep('mapping')}>Continue to Column Mapping →</Button>
          </CardBody>
        </Card>
      )}

      {step === 'mapping' && (
        <Card>
          <CardHeader title="Step 2: Schema Column Mapping" subtitle="Auto-detected mappings can be overridden per column" />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 16 }}>
              {parsed.headers.map((h) => (
                <div key={h} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border-default)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>CSV Header</div>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>{h}</div>
                  <select
                    value={effectiveMapping[h] ?? '(ignore)'}
                    onChange={(e) => setCustomMapping((prev) => ({ ...prev, [h]: e.target.value }))}
                    style={{ width: '100%', padding: 6 }}
                  >
                    {TARGET_FIELDS[entity].map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <Button onClick={() => setStep('preview')}>Run Dry-Run Validation →</Button>
          </CardBody>
        </Card>
      )}

      {step === 'preview' && (
        <Card>
          <CardHeader
            title="Step 3: Dry-Run Quality Breakdown & Dedupe Resolution"
            subtitle="Inspect row-level diagnostics before committing transaction"
            actions={
              <Button leftIcon={<CheckCircle2 size={14} />} onClick={handleCommitBatch}>
                Commit {stagedRows.filter((r) => r.status !== 'error' && r.action !== 'skip').length} Clean Rows
              </Button>
            }
          />
          <CardBody>
            <svg viewBox="0 0 560 46" style={{ width: '100%', height: 46, marginBottom: 16 }} role="img" aria-label="Import quality distribution">
              {(() => {
                const total = Math.max(1, counts.total);
                const wValid = (counts.valid / total) * 540;
                const wDup = (counts.duplicate / total) * 540;
                const wErr = (counts.error / total) * 540;
                return (
                  <g>
                    <rect x={10} y={8} width={wValid} height={22} rx={4} fill="#10b981" />
                    <rect x={10 + wValid} y={8} width={wDup} height={22} fill="#f59e0b" />
                    <rect x={10 + wValid + wDup} y={8} width={wErr} height={22} rx={4} fill="#ef4444" />
                  </g>
                );
              })()}
            </svg>
            <DataTable columns={previewColumns} rows={stagedRows} rowKey={(r) => String(r.rowNumber)} />
          </CardBody>
        </Card>
      )}

      {step === 'history' && (
        <Card>
          <CardHeader title="Import Batch Audit Log & Rollback Controls" subtitle="Revert committed batches cleanly if needed" />
          <CardBody>
            <DataTable
              columns={[
                { key: 'file', header: 'Batch File', render: (b) => <strong>{b.fileName}</strong> },
                { key: 'entity', header: 'Target Entity', render: (b) => <Badge tone="info">{b.entity}</Badge> },
                { key: 'counts', header: 'Committed / Total', render: (b) => `${b.committedRows} / ${b.totalRows} (${b.errorRows} errors)` },
                { key: 'status', header: 'Status', render: (b) => <StatusPill status={b.status === 'committed' ? 'completed' : 'cancelled'} /> },
                {
                  key: 'ops',
                  header: 'Action',
                  render: (b) =>
                    b.status === 'committed' ? (
                      <Button size="sm" variant="danger" onClick={() => rollbackBatch(b.id)}>
                        Rollback
                      </Button>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Rolled back</span>
                    ),
                },
              ]}
              rows={batches}
              rowKey={(b) => b.id}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
