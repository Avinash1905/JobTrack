import React, { useMemo, useState } from 'react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface CoverLetterPreset {
  id: string;
  name: string;
  tone: 'technical_direct' | 'product_impact' | 'new_grad' | 'executive_lead';
  body: string;
}

const COVER_PRESETS: CoverLetterPreset[] = [
  {
    id: 'cl-tech',
    name: 'Systems & Scale Direct',
    tone: 'technical_direct',
    body: 'Dear {{hiringManager}},\n\nI am applying for {{roleTitle}} at {{companyName}}. Recently, I engineered {{keyProject}} reducing tail latency by {{metricImpact}}. My background across {{coreSkills}} aligns directly with your architecture priorities.\n\nBest regards,\n{{candidateName}}',
  },
  {
    id: 'cl-grad',
    name: 'Campus / New-Grad Potential',
    tone: 'new_grad',
    body: 'Dear {{hiringManager}},\n\nAs a graduating Computer Science student applying for {{roleTitle}} at {{companyName}}, I built {{keyProject}} and delivered {{metricImpact}} during my systems coursework and internships using {{coreSkills}}.\n\nSincerely,\n{{candidateName}}',
  },
];

export const CoverLetterTemplatesLibrary: React.FC = () => {
  const [selectedId, setSelectedId] = useState(COVER_PRESETS[0]!.id);
  const [companyName, setCompanyName] = useState('Stripe');
  const [roleTitle, setRoleTitle] = useState('Backend Engineer');
  const [keyProject, setKeyProject] = useState('a fault-tolerant job pipeline engine');
  const [metricImpact, setMetricImpact] = useState('42%');

  const preset = COVER_PRESETS.find((p) => p.id === selectedId) ?? COVER_PRESETS[0]!;
  const rendered = useMemo(() => {
    const vars: Record<string, string> = {
      hiringManager: 'Hiring Team',
      companyName,
      roleTitle,
      keyProject,
      metricImpact,
      coreSkills: 'TypeScript, Python, PostgreSQL',
      candidateName: 'Avinash Rayavarapu',
    };
    return preset.body.replaceAll(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_m, k: string) => vars[k] ?? k);
  }, [preset, companyName, roleTitle, keyProject, metricImpact]);

  return (
    <Card>
      <CardHeader title="Cover Letter Preset Library" subtitle="Instant role-tailored cover letter interpolation" />
      <CardBody>
        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          {COVER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: p.id === preset.id ? '2px solid #2563eb' : '1px solid var(--jt-border, #cbd5e1)',
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10, marginBottom: 14 }}>
          <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company" style={{ padding: 7 }} />
          <input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="Role Title" style={{ padding: 7 }} />
          <input value={keyProject} onChange={(e) => setKeyProject(e.target.value)} placeholder="Key Project" style={{ padding: 7 }} />
          <input value={metricImpact} onChange={(e) => setMetricImpact(e.target.value)} placeholder="Metric" style={{ padding: 7 }} />
        </div>
        <pre style={{ whiteSpace: 'pre-wrap', padding: 16, borderRadius: 8, background: 'var(--jt-surface-alt, #f8fafc)', fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.6 }}>
          {rendered}
        </pre>
      </CardBody>
    </Card>
  );
};
