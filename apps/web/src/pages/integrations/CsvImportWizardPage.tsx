import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, CheckCircle2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

const TARGET_JOBTRACK_FIELDS = ['companyName', 'jobTitle', 'location', 'status', 'expectedSalary', 'jobUrl', '(ignore)'] as const;

const SAMPLE_CSV = `Company,Position,City,Current Stage,Comp,Posting Link
Stripe,Backend Engineer,San Francisco,Interviewing,195000,https://stripe.com/jobs/1
Linear,Frontend Systems Engineer,Remote,Applied,180000,https://linear.app/careers`;

export const CsvImportWizardPage: React.FC = () => {
  const [rawCsv, setRawCsv] = useState(SAMPLE_CSV);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({
    Company: 'companyName',
    Position: 'jobTitle',
    City: 'location',
    'Current Stage': 'status',
    Comp: 'expectedSalary',
    'Posting Link': 'jobUrl',
  });
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const parsed = useMemo(() => {
    const lines = rawCsv.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length === 0) return { headers: [], rows: [] };
    const headers = lines[0]!.split(',').map((h) => h.trim());
    const rows = lines.slice(1).map((line) => line.split(',').map((c) => c.trim()));
    return { headers, rows };
  }, [rawCsv]);

  return (
    <Card>
      <CardHeader
        title="CSV Application Column Mapping Wizard"
        subtitle="Map external spreadsheet headers to JobTrack schema fields before bulk import"
        actions={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <FileSpreadsheet size={15} /> {parsed.rows.length} rows detected
          </span>
        }
      />
      <CardBody>
        <textarea
          rows={5}
          value={rawCsv}
          onChange={(e) => {
            setRawCsv(e.target.value);
            setImportedCount(null);
          }}
          style={{ width: '100%', padding: 10, fontFamily: 'monospace', fontSize: 12, marginBottom: 16 }}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 16 }}>
          {parsed.headers.map((header) => (
            <div key={header} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--jt-border, #e2e8f0)' }}>
              <div style={{ fontSize: 11, opacity: 0.7 }}>CSV Header</div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>{header}</div>
              <select
                value={columnMap[header] ?? '(ignore)'}
                onChange={(e) => setColumnMap((prev) => ({ ...prev, [header]: e.target.value }))}
                style={{ width: '100%', padding: 6 }}
              >
                {TARGET_JOBTRACK_FIELDS.map((field) => (
                  <option key={field} value={field}>
                    {field}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setImportedCount(parsed.rows.length)}
          style={{ padding: '8px 16px', fontWeight: 600, cursor: 'pointer' }}
        >
          Preview & Confirm Bulk Import ({parsed.rows.length} records)
        </button>

        {importedCount !== null && (
          <span style={{ marginLeft: 12, display: 'inline-flex', alignItems: 'center', gap: 6, color: '#059669', fontSize: 13, fontWeight: 600 }}>
            <CheckCircle2 size={15} /> Mapped and staged {importedCount} applications cleanly.
          </span>
        )}
      </CardBody>
    </Card>
  );
};
