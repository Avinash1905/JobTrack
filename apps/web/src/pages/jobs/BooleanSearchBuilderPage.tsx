import React, { useMemo, useState } from 'react';
import { Copy, Plus, Search, Trash2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface BooleanClause {
  id: string;
  operator: 'AND' | 'OR' | 'NOT';
  field: 'title' | 'skills' | 'company' | 'location';
  term: string;
}

export const BooleanSearchBuilderPage: React.FC = () => {
  const [clauses, setClauses] = useState<BooleanClause[]>([
    { id: 'c1', operator: 'AND', field: 'title', term: 'Backend Engineer' },
    { id: 'c2', operator: 'OR', field: 'skills', term: 'TypeScript' },
    { id: 'c3', operator: 'OR', field: 'skills', term: 'Go' },
    { id: 'c4', operator: 'NOT', field: 'company', term: 'Staffing Agency' },
  ]);
  const [workMode, setWorkMode] = useState<'any' | 'remote' | 'hybrid'>('remote');
  const [minSalaryUsd, setMinSalaryUsd] = useState(140000);
  const [copied, setCopied] = useState(false);

  const generatedQuery = useMemo(() => {
    const parts: string[] = [];
    for (const clause of clauses) {
      const cleanTerm = clause.term.trim();
      if (!cleanTerm) continue;
      const quoted = cleanTerm.includes(' ') ? `"${cleanTerm}"` : cleanTerm;
      const expr = `${clause.field}:${quoted}`;
      if (parts.length === 0) {
        parts.push(clause.operator === 'NOT' ? `-${expr}` : expr);
      } else if (clause.operator === 'NOT') {
        parts.push(`AND -${expr}`);
      } else {
        parts.push(`${clause.operator} ${expr}`);
      }
    }
    if (workMode !== 'any') parts.push(`workMode:${workMode}`);
    if (minSalaryUsd > 0) parts.push(`salary>=${minSalaryUsd}`);
    return parts.join(' ');
  }, [clauses, workMode, minSalaryUsd]);

  const addClause = () => {
    setClauses((prev) => [
      ...prev,
      { id: `c_${Date.now()}`, operator: 'AND', field: 'skills', term: 'Kubernetes' },
    ]);
  };

  return (
    <Card>
      <CardHeader
        title="Visual Boolean Job Search Builder"
        subtitle="Construct multi-clause recruiter and job discovery search queries without memorizing syntax"
        actions={
          <button type="button" onClick={addClause} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px' }}>
            <Plus size={14} /> Add Clause
          </button>
        }
      />
      <CardBody>
        <div style={{ display: 'grid', gap: 10 }}>
          {clauses.map((clause, idx) => (
            <div key={clause.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                value={clause.operator}
                disabled={idx === 0 && clause.operator !== 'NOT'}
                onChange={(e) =>
                  setClauses((prev) =>
                    prev.map((c) => (c.id === clause.id ? { ...c, operator: e.target.value as BooleanClause['operator'] } : c)),
                  )
                }
                style={{ padding: 6 }}
              >
                <option value="AND">AND</option>
                <option value="OR">OR</option>
                <option value="NOT">NOT</option>
              </select>
              <select
                value={clause.field}
                onChange={(e) =>
                  setClauses((prev) =>
                    prev.map((c) => (c.id === clause.id ? { ...c, field: e.target.value as BooleanClause['field'] } : c)),
                  )
                }
                style={{ padding: 6 }}
              >
                <option value="title">Role Title</option>
                <option value="skills">Skill / Tech</option>
                <option value="company">Company</option>
                <option value="location">Location</option>
              </select>
              <input
                value={clause.term}
                onChange={(e) =>
                  setClauses((prev) =>
                    prev.map((c) => (c.id === clause.id ? { ...c, term: e.target.value } : c)),
                  )
                }
                style={{ flex: 1, minWidth: 180, padding: 6 }}
                placeholder="Enter keyword..."
              />
              <button
                type="button"
                aria-label="Remove clause"
                onClick={() => setClauses((prev) => prev.filter((c) => c.id !== clause.id))}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap', fontSize: 13 }}>
          <label>
            Work Mode:{' '}
            <select value={workMode} onChange={(e) => setWorkMode(e.target.value as 'any' | 'remote' | 'hybrid')}>
              <option value="any">Any</option>
              <option value="remote">Remote Only</option>
              <option value="hybrid">Hybrid Only</option>
            </select>
          </label>
          <label>
            Minimum Annual USD:{' '}
            <input
              type="number"
              step={10000}
              value={minSalaryUsd}
              onChange={(e) => setMinSalaryUsd(Number(e.target.value))}
            />
          </label>
        </div>

        <div
          style={{
            marginTop: 18,
            padding: 14,
            borderRadius: 8,
            background: '#0f172a',
            color: '#e2e8f0',
            fontFamily: 'monospace',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, wordBreak: 'break-all' }}>
            <Search size={15} />
            {generatedQuery || '(empty query)'}
          </span>
          <button
            type="button"
            onClick={() => {
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(generatedQuery);
              }
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', cursor: 'pointer' }}
          >
            <Copy size={13} />
            {copied ? 'Copied' : 'Copy DSL'}
          </button>
        </div>
      </CardBody>
    </Card>
  );
};
