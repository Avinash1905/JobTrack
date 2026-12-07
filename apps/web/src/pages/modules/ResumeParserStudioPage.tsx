import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Download,
  FileText,
  Layers,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

const SAMPLE_RESUME = `# Maya Lin
maya.lin@example.dev | +1 (415) 555-0192 | https://github.com/mayalin | https://linkedin.com/in/mayalin

## Summary
Senior Distributed Systems Engineer with 7+ years building TypeScript, Go, and PostgreSQL platforms at high scale.

## Experience
### Senior Software Engineer — CloudScale Payments (2022 - Present)
- Architected partitioned outbox workers in Go and Kafka, reducing p99 settlement latency by 64% (410ms to 148ms) at 38k TPS.
- Engineered adaptive PostgreSQL query plan caching and storage tiering, saving $185k/year in database spend.
- Helped team with code reviews and sprint planning across three backend squads.

### Software Engineer II — MetricFlow (2019 - 2022)
- Migrated monolith cron jobs to idempotent queue consumers on Kubernetes, lifting job completion SLO from 99.1% to 99.98%.
- Built TypeScript + React observability console used by 1,400 internal engineers.

## Technical Skills
TypeScript, Go, Python, PostgreSQL, SQLite, Kafka, Kubernetes, Docker, AWS, Terraform, React, OpenTelemetry

## Education
B.S. Computer Science — University of Washington (2015 - 2019)`;

const SAMPLE_JD = `We are hiring a Senior Backend Engineer experienced in TypeScript, Go, PostgreSQL, Kafka, Kubernetes, AWS, Terraform, and Distributed Systems with OpenTelemetry observability.`;

const KNOWN_SKILLS = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Go',
  'Rust',
  'React',
  'Node.js',
  'PostgreSQL',
  'SQLite',
  'Redis',
  'Kafka',
  'Kubernetes',
  'Docker',
  'AWS',
  'Terraform',
  'OpenTelemetry',
  'Distributed Systems',
  'GraphQL',
];

const STRONG_VERBS = new Set([
  'architected',
  'engineered',
  'designed',
  'spearheaded',
  'launched',
  'scaled',
  'optimized',
  'reduced',
  'migrated',
  'built',
  'implemented',
]);

const WEAK_VERBS = new Set(['helped', 'assisted', 'worked', 'handled', 'supported']);

interface ParsedBulletView {
  id: string;
  section: string;
  text: string;
  leadVerb: string;
  strength: 'strong' | 'moderate' | 'weak';
  metrics: string[];
  impactScore: number;
  hint: string;
}

export function ResumeParserStudioPage() {
  const [activeTab, setActiveTab] = useState<'studio' | 'bullets' | 'jd_diff' | 'diagnostics'>('studio');
  const [rawText, setRawText] = useState(SAMPLE_RESUME);
  const [jdText, setJdText] = useState(SAMPLE_JD);

  const parsed = useMemo(() => {
    const lines = rawText.split(/\r?\n/);
    const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
    const nameGuess = (nonEmpty[0] ?? 'Unknown').replace(/^[#\s]+/, '');
    const email = rawText.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0] ?? null;
    const phone = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}/)?.[0] ?? null;
    const urls = rawText.match(/https?:\/\/[^\s)>]+/gi) ?? [];

    const sections: Array<{ heading: string; lineCount: number }> = [];
    let currentHeading = 'Header';
    let currentLines = 0;

    for (const ln of lines) {
      const clean = ln.replace(/^[#*\s]+|[:\s]+$/g, '').toLowerCase();
      if (/^(summary|experience|work experience|technical skills|skills|education|projects)$/.test(clean)) {
        if (currentLines > 0) sections.push({ heading: currentHeading, lineCount: currentLines });
        currentHeading = ln.replace(/^[#*\s]+|[:\s]+$/g, '');
        currentLines = 0;
      } else {
        currentLines += 1;
      }
    }
    if (currentLines > 0) sections.push({ heading: currentHeading, lineCount: currentLines });

    const lowerText = rawText.toLowerCase();
    const detectedSkills = KNOWN_SKILLS.filter((sk) => lowerText.includes(sk.toLowerCase()));

    const bullets: ParsedBulletView[] = [];
    let activeSec = 'Experience';
    let bIdx = 0;
    for (const ln of lines) {
      const t = ln.trim();
      if (/^##\s+/.test(t)) activeSec = t.replace(/^##\s+/, '');
      if (!/^[-*•]\s+/.test(t)) continue;
      const body = t.replace(/^[-*•]\s+/, '').trim();
      bIdx += 1;
      const first = (body.split(/\s+/)[0] ?? '').replace(/[^a-zA-Z]/g, '');
      const firstLower = first.toLowerCase();
      const strength: 'strong' | 'moderate' | 'weak' = STRONG_VERBS.has(firstLower)
        ? 'strong'
        : WEAK_VERBS.has(firstLower)
        ? 'weak'
        : 'moderate';
      const metrics =
        body.match(/(?:\$\d[\d,.]*[kmb]?|\d+(?:\.\d+)?%|\d+(?:\.\d+)?x|\b\d[\d,.]*\s*(?:ms|tps|rps|users|engineers)\b)/gi) ??
        [];
      let score = 25;
      if (strength === 'strong') score += 30;
      else if (strength === 'moderate') score += 18;
      else score += 5;
      if (metrics.length >= 2) score += 32;
      else if (metrics.length === 1) score += 24;
      if (body.length >= 50 && body.length <= 210) score += 13;

      const hint =
        strength === 'weak'
          ? 'Replace passive opener with Architected, Engineered, or Reduced.'
          : metrics.length === 0
          ? 'Add quantifiable metrics (%, $, ms, TPS).'
          : 'Strong quantified impact bullet.';

      bullets.push({
        id: `bul_${bIdx}`,
        section: activeSec,
        text: body,
        leadVerb: first,
        strength,
        metrics,
        impactScore: Math.min(100, score),
        hint,
      });
    }

    const quantifiedCount = bullets.filter((b) => b.metrics.length > 0).length;
    const quantRatio = bullets.length > 0 ? Math.round((quantifiedCount / bullets.length) * 100) : 0;
    const wordCount = rawText.trim().split(/\s+/).filter(Boolean).length;
    const atsScore = Math.min(
      100,
      42 + (email ? 14 : 0) + (phone ? 6 : 0) + Math.min(18, sections.length * 4) + Math.round((quantRatio / 100) * 20)
    );

    const jdLower = jdText.toLowerCase();
    const jdRequired = KNOWN_SKILLS.filter((sk) => jdLower.includes(sk.toLowerCase()));
    const matchedJd = jdRequired.filter((sk) => detectedSkills.includes(sk));
    const missingJd = jdRequired.filter((sk) => !detectedSkills.includes(sk));
    const jdCoverage = jdRequired.length > 0 ? Math.round((matchedJd.length / jdRequired.length) * 100) : 100;

    return {
      nameGuess,
      email,
      phone,
      urls,
      sections,
      detectedSkills,
      bullets,
      quantRatio,
      wordCount,
      atsScore,
      matchedJd,
      missingJd,
      jdCoverage,
    };
  }, [rawText, jdText]);

  const bulletColumns: TableColumn<ParsedBulletView>[] = [
    {
      key: 'bullet',
      header: 'Bullet & Rewrite Hint',
      render: (row) => (
        <div>
          <div style={{ fontSize: 13 }}>{row.text}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>{row.hint}</div>
        </div>
      ),
    },
    {
      key: 'verb',
      header: 'Lead Verb',
      render: (row) => (
        <Badge tone={row.strength === 'strong' ? 'success' : row.strength === 'weak' ? 'danger' : 'info'}>
          {row.leadVerb || 'none'} ({row.strength})
        </Badge>
      ),
    },
    {
      key: 'metrics',
      header: 'Metrics',
      render: (row) => (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {row.metrics.length > 0 ? (
            row.metrics.map((m) => <Badge key={m} tone="success">{m}</Badge>)
          ) : (
            <Badge tone="warning">Unquantified</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Impact',
      render: (row) => <strong>{row.impactScore}/100</strong>,
    },
  ];

  function exportParsedJson() {
    const blob = new Blob([JSON.stringify(parsed, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'parsed-resume-v2.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Cpu size={22} />
            Resume Parser Studio v2
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Multi-pass section segmentation, NER skill extraction, bullet quantification scoring, and JD keyword diff
          </p>
        </div>
        <Button variant="secondary" leftIcon={<Download size={15} />} onClick={exportParsedJson}>
          Export Parsed JSON
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard label="ATS Readiness" value={`${parsed.atsScore}/100`} delta={`${parsed.wordCount} words`} icon={<CheckCircle2 size={18} />} />
        <StatCard label="Extracted Skills" value={parsed.detectedSkills.length} delta={`${parsed.sections.length} sections detected`} icon={<Layers size={18} />} />
        <StatCard label="Quantified Bullets" value={`${parsed.quantRatio}%`} delta={`${parsed.bullets.length} bullets parsed`} icon={<Sparkles size={18} />} />
        <StatCard label="JD Keyword Coverage" value={`${parsed.jdCoverage}%`} delta={`${parsed.missingJd.length} missing keywords`} icon={<FileText size={18} />} />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(['studio', 'bullets', 'jd_diff', 'diagnostics'] as const).map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={activeTab === tab ? 'primary' : 'secondary'}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'studio'
              ? 'Parser Workspace'
              : tab === 'bullets'
              ? `Bullet Impact (${parsed.bullets.length})`
              : tab === 'jd_diff'
              ? 'JD Keyword Diff'
              : 'ATS Diagnostics'}
          </Button>
        ))}
      </div>

      {activeTab === 'studio' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Raw Resume Input (Markdown / Plain Text)" subtitle="Paste or edit resume text to re-parse live" />
            <CardBody>
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={18}
                style={{
                  width: '100%',
                  fontFamily: 'monospace',
                  fontSize: 12.5,
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border-color, #d1d5db)',
                  boxSizing: 'border-box',
                }}
              />
            </CardBody>
          </Card>

          <div style={{ display: 'grid', gap: 16 }}>
            <Card>
              <CardHeader title="Extracted Contact & Identity" subtitle={parsed.nameGuess} />
              <CardBody>
                <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                  <div>Email: <strong>{parsed.email ?? 'Not detected'}</strong></div>
                  <div>Phone: <strong>{parsed.phone ?? 'Not detected'}</strong></div>
                  <div>Links: <strong>{parsed.urls.length} URL(s)</strong></div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Detected Skill Entities" subtitle="Canonical taxonomy normalization" />
              <CardBody>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {parsed.detectedSkills.map((sk) => (
                    <Badge key={sk} tone="info">{sk}</Badge>
                  ))}
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Bullet Impact Distribution" subtitle="Score per parsed experience bullet" />
              <CardBody>
                <svg viewBox="0 0 320 140" style={{ width: '100%', height: 140 }}>
                  {parsed.bullets.map((b, idx) => {
                    const barW = Math.round((b.impactScore / 100) * 200);
                    const y = 10 + idx * 24;
                    return (
                      <g key={b.id}>
                        <text x={4} y={y + 13} fontSize={11} fill="#374151">
                          #{idx + 1} {b.leadVerb}
                        </text>
                        <rect x={95} y={y} width={barW} height={15} rx={4} fill={b.impactScore >= 75 ? '#10b981' : '#f59e0b'} />
                        <text x={100 + barW} y={y + 12} fontSize={11} fill="#111827">
                          {b.impactScore}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'bullets' && (
        <Card>
          <CardHeader title="Bullet Action-Verb & Quantification Audit" subtitle="Deterministic scoring of every experience/project bullet" />
          <CardBody>
            <DataTable columns={bulletColumns} rows={parsed.bullets} rowKey={(r) => r.id} />
          </CardBody>
        </Card>
      )}

      {activeTab === 'jd_diff' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Target Job Description" subtitle="Paste JD text to evaluate keyword gap" />
            <CardBody>
              <textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={10}
                style={{
                  width: '100%',
                  fontSize: 13,
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border-color, #d1d5db)',
                  boxSizing: 'border-box',
                }}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={`JD Coverage: ${parsed.jdCoverage}%`} subtitle="Matched vs missing canonical skills" />
            <CardBody>
              <div style={{ display: 'grid', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>Matched Keywords</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {parsed.matchedJd.map((k) => (
                      <Badge key={k} tone="success">{k}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>Missing Keywords</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {parsed.missingJd.map((k) => (
                      <Badge key={k} tone="warning">{k}</Badge>
                    ))}
                    {parsed.missingJd.length === 0 && <Badge tone="success">100% coverage</Badge>}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'diagnostics' && (
        <Card>
          <CardHeader title="ATS Structural & Formatting Checks" subtitle="Actionable checks for automated parsing reliability" />
          <CardBody>
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, borderRadius: 8, border: '1px solid #e5e7eb' }}>
                <span>Contact Email Presence</span>
                <StatusPill status={parsed.email ? 'completed' : 'rejected'} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, borderRadius: 8, border: '1px solid #e5e7eb' }}>
                <span>Quantified Bullet Density (&gt;= 40%)</span>
                <StatusPill status={parsed.quantRatio >= 40 ? 'completed' : 'preparing'} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: 10, borderRadius: 8, border: '1px solid #e5e7eb' }}>
                <span>Canonical Section Headers ({parsed.sections.length})</span>
                <StatusPill status={parsed.sections.length >= 3 ? 'completed' : 'preparing'} />
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
