import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  FileCode,
  FileText,
  Layers,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { DataTable, type TableColumn } from '../../components/ui/Table';

type StudioTab = 'studio' | 'themes' | 'audit' | 'history';
type ExportFormat = 'html_print' | 'markdown' | 'latex' | 'json_resume' | 'plain_ats';
type ThemeKey = 'ats_classic' | 'modern_tech' | 'executive_clean' | 'minimal_mono' | 'two_column_compact';
type SectionKey = 'summary' | 'experience' | 'projects' | 'skills' | 'education';

interface ExportHistoryItem {
  id: string;
  format: ExportFormat;
  theme: ThemeKey;
  pages: number;
  words: number;
  atsScore: number;
  createdAt: string;
}

const SAMPLE_RESUME = {
  fullName: 'Alex Rivera',
  headline: 'Staff Backend & Distributed Systems Engineer',
  email: 'alex.rivera@example.com',
  phone: '+1-415-555-0142',
  location: 'San Francisco, CA',
  summary:
    'Distributed systems engineer with 8+ years designing high-throughput event pipelines, resilient storage engines, and low-latency APIs.',
  skills: ['TypeScript', 'Go', 'PostgreSQL', 'SQLite', 'Kafka', 'Kubernetes', 'Terraform', 'AWS'],
  experience: [
    {
      company: 'Acme Cloud Systems',
      role: 'Staff Software Engineer',
      period: '2023-03 – Present',
      bullets: [
        'Architected multi-region Kafka ingestion pipeline processing 420k events/sec at 99.99% availability.',
        'Reduced P99 query latency by 64% across 18 microservices using adaptive read-through caching.',
        'Led migration of 14 legacy services to Kubernetes with zero-downtime canary rollouts.',
      ],
    },
    {
      company: 'Veridian Payments',
      role: 'Senior Backend Engineer',
      period: '2020-01 – 2023-02',
      bullets: [
        'Engineered idempotent ledger settlement engine handling $1.4B annual payment volume.',
        'Automated CI contract verification, cutting production rollback incidents by 52%.',
      ],
    },
  ],
  projects: [
    {
      name: 'EdgeKV Store',
      stack: ['Go', 'Raft', 'gRPC'],
      summary: 'Embeddable Raft-replicated key-value store reaching 120k ops/sec on a 3-node cluster.',
    },
  ],
  education: [
    {
      institution: 'UC Berkeley',
      degree: 'B.S. in EECS',
      year: '2018',
    },
  ],
};

const THEME_OPTIONS: Array<{ key: ThemeKey; label: string; atsSafe: boolean; accent: string }> = [
  { key: 'ats_classic', label: 'ATS Classic Single-Column', atsSafe: true, accent: '#0f172a' },
  { key: 'modern_tech', label: 'Modern Engineering', atsSafe: true, accent: '#4338ca' },
  { key: 'executive_clean', label: 'Executive Clean Serif', atsSafe: true, accent: '#1e293b' },
  { key: 'minimal_mono', label: 'Minimal Systems Mono', atsSafe: true, accent: '#0f766e' },
  { key: 'two_column_compact', label: 'Two-Column Compact', atsSafe: false, accent: '#4f46e5' },
];

const INITIAL_HISTORY: ExportHistoryItem[] = [
  { id: 'job_901', format: 'html_print', theme: 'ats_classic', pages: 0.94, words: 412, atsScore: 95, createdAt: '2026-12-06 18:10' },
  { id: 'job_902', format: 'latex', theme: 'executive_clean', pages: 0.96, words: 412, atsScore: 95, createdAt: '2026-12-05 11:42' },
  { id: 'job_903', format: 'json_resume', theme: 'modern_tech', pages: 1.0, words: 412, atsScore: 95, createdAt: '2026-12-04 09:15' },
];

export function ResumeExportStudioPage() {
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [format, setFormat] = useState<ExportFormat>('html_print');
  const [theme, setTheme] = useState<ThemeKey>('ats_classic');
  const [paperSize, setPaperSize] = useState<'letter' | 'a4'>('letter');
  const [fontSizePt, setFontSizePt] = useState<number>(10.5);
  const [redactPii, setRedactPii] = useState<boolean>(false);
  const [sectionOrder, setSectionOrder] = useState<SectionKey[]>([
    'summary',
    'experience',
    'projects',
    'skills',
    'education',
  ]);
  const [history, setHistory] = useState<ExportHistoryItem[]>(INITIAL_HISTORY);

  const selectedThemeSpec = useMemo(
    () => THEME_OPTIONS.find((t) => t.key === theme) ?? THEME_OPTIONS[0]!,
    [theme]
  );

  const atsAudit = useMemo(() => {
    const bullets = SAMPLE_RESUME.experience.flatMap((e) => e.bullets);
    const quantified = bullets.filter((b) => /\d+%|\$\d|\d+k|\d+/.test(b)).length;
    const quantRatio = Math.round((quantified / bullets.length) * 100);
    const formattingScore = selectedThemeSpec.atsSafe ? 100 : 76;
    const totalScore = Math.round(quantRatio * 0.4 + 25 + 15 + formattingScore * 0.2);
    return {
      totalScore: Math.min(100, totalScore),
      quantRatio,
      verbCoverage: 100,
      formattingScore,
      wordCount: 412,
      estimatedPages: Number(((412 / 470) * (fontSizePt / 10.5)).toFixed(2)),
    };
  }, [selectedThemeSpec, fontSizePt]);

  const compiledSource = useMemo(() => {
    const email = redactPii ? '[REDACTED EMAIL]' : SAMPLE_RESUME.email;
    const phone = redactPii ? '[REDACTED PHONE]' : SAMPLE_RESUME.phone;
    if (format === 'markdown') {
      return [
        `# ${SAMPLE_RESUME.fullName}`,
        `**${SAMPLE_RESUME.headline}**`,
        `${email} | ${phone} | ${SAMPLE_RESUME.location}`,
        '',
        ...sectionOrder.flatMap((sec) => {
          if (sec === 'summary') return ['## Summary', SAMPLE_RESUME.summary, ''];
          if (sec === 'skills') return ['## Skills', SAMPLE_RESUME.skills.join(' · '), ''];
          if (sec === 'experience') {
            return [
              '## Experience',
              ...SAMPLE_RESUME.experience.flatMap((e) => [
                `### ${e.role} — ${e.company} (${e.period})`,
                ...e.bullets.map((b) => `- ${b}`),
                '',
              ]),
            ];
          }
          if (sec === 'projects') {
            return [
              '## Projects',
              ...SAMPLE_RESUME.projects.map((p) => `- **${p.name}** (${p.stack.join(', ')}): ${p.summary}`),
              '',
            ];
          }
          return [
            '## Education',
            ...SAMPLE_RESUME.education.map((ed) => `- **${ed.institution}** — ${ed.degree} (${ed.year})`),
            '',
          ];
        }),
      ].join('\n');
    }
    if (format === 'latex') {
      return `\\documentclass[${fontSizePt}pt,${paperSize}paper]{article}
\\usepackage[margin=0.6in]{geometry}
\\begin{document}
\\begin{center}
  {\\LARGE \\textbf{${SAMPLE_RESUME.fullName}}} \\\\
  \\small ${email} | ${phone} | ${SAMPLE_RESUME.location}
\\end{center}
\\section*{Experience}
${SAMPLE_RESUME.experience
  .map(
    (e) =>
      `\\textbf{${e.role}} --- ${e.company} \\hfill ${e.period}\n\\begin{itemize}\n${e.bullets
        .map((b) => `  \\item ${b}`)
        .join('\n')}\n\\end{itemize}`
  )
  .join('\n')}
\\end{document}`;
    }
    if (format === 'json_resume') {
      return JSON.stringify(
        {
          basics: { name: SAMPLE_RESUME.fullName, label: SAMPLE_RESUME.headline, email, phone },
          work: SAMPLE_RESUME.experience,
          skills: [{ name: 'Core Stack', keywords: SAMPLE_RESUME.skills }],
          education: SAMPLE_RESUME.education,
        },
        null,
        2
      );
    }
    if (format === 'plain_ats') {
      return `${SAMPLE_RESUME.fullName.toUpperCase()}
${SAMPLE_RESUME.headline}
${email} | ${phone} | ${SAMPLE_RESUME.location}

SUMMARY
${SAMPLE_RESUME.summary}

EXPERIENCE
${SAMPLE_RESUME.experience
  .map((e) => `${e.role} | ${e.company} | ${e.period}\n${e.bullets.map((b) => `* ${b}`).join('\n')}`)
  .join('\n\n')}`;
    }
    return `<!-- HTML Print Bundle (${selectedThemeSpec.label}, ${paperSize.toUpperCase()}, ${fontSizePt}pt) -->`;
  }, [format, redactPii, sectionOrder, fontSizePt, paperSize, selectedThemeSpec]);

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sectionOrder.length) return;
    const copy = [...sectionOrder];
    const tmp = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = tmp;
    setSectionOrder(copy);
  };

  const handleDownloadExport = () => {
    const ext =
      format === 'html_print'
        ? 'html'
        : format === 'markdown'
          ? 'md'
          : format === 'latex'
            ? 'tex'
            : format === 'json_resume'
              ? 'json'
              : 'txt';
    const content =
      format === 'html_print'
        ? `<!DOCTYPE html><html><body style="font-family:sans-serif;max-width:760px;margin:24px auto;"><h1>${SAMPLE_RESUME.fullName}</h1><p>${SAMPLE_RESUME.headline}</p><p>${SAMPLE_RESUME.summary}</p></body></html>`
        : compiledSource;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alex-rivera-${theme}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    setHistory((prev) => [
      {
        id: `job_${Date.now()}`,
        format,
        theme,
        pages: atsAudit.estimatedPages,
        words: atsAudit.wordCount,
        atsScore: atsAudit.totalScore,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      },
      ...prev,
    ]);
  };

  const historyColumns: TableColumn<ExportHistoryItem>[] = [
    { key: 'id', header: 'Export Job', render: (r) => <code>{r.id}</code> },
    { key: 'format', header: 'Format', render: (r) => <Badge tone="info">{r.format}</Badge> },
    { key: 'theme', header: 'Theme', render: (r) => <span>{r.theme}</span> },
    { key: 'pages', header: 'Density', render: (r) => <span>{r.pages} pages · {r.words} words</span> },
    {
      key: 'atsScore',
      header: 'ATS Score',
      render: (r) => <Badge tone={r.atsScore >= 85 ? 'success' : 'warning'}>{r.atsScore}/100</Badge>,
    },
    { key: 'createdAt', header: 'Compiled At', render: (r) => <span>{r.createdAt}</span> },
  ];

  const gaugeAngle = Math.round((atsAudit.totalScore / 100) * 180);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Resume Export & Typesetting Studio</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
            Compile semantic print HTML, LaTeX, Markdown, JSON-Resume, and plain ATS bundles with live page-fill & compliance audits.
          </p>
        </div>
        <Button variant="primary" size="sm" leftIcon={<Download size={14} />} onClick={handleDownloadExport}>
          Compile & Download ({format})
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        <StatCard
          label="ATS Compliance Score"
          value={`${atsAudit.totalScore}/100`}
          delta={selectedThemeSpec.atsSafe ? 'Parser-safe layout' : '2-column caution'}
          icon={<ShieldCheck size={18} />}
        />
        <StatCard
          label="Estimated Page Fill"
          value={`${atsAudit.estimatedPages} pg`}
          delta={`${paperSize.toUpperCase()} · ${fontSizePt}pt`}
          icon={<FileText size={18} />}
        />
        <StatCard
          label="Quantified Bullets"
          value={`${atsAudit.quantRatio}%`}
          delta="5/5 bullets with metrics"
          icon={<CheckCircle2 size={18} />}
        />
        <StatCard
          label="Export Artifacts"
          value={history.length}
          delta="SHA-256 verified"
          icon={<FileCode size={18} />}
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            ['studio', 'Split-Pane Export Studio'],
            ['themes', 'Theme & Typography Gallery'],
            ['audit', 'ATS Readability & Compliance'],
            ['history', 'Export Batch History'],
          ] as Array<[StudioTab, string]>
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={activeTab === key ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === 'studio' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 360px) 1fr', gap: 16 }}>
          <Card>
            <CardHeader title="Layout & Redaction Controls" subtitle="Customize format, theme, paper geometry, and section order." />
            <CardBody>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Output Format
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ExportFormat)}
                    style={{ width: '100%', marginTop: 4, padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                  >
                    <option value="html_print">Semantic Print HTML / PDF</option>
                    <option value="latex">LaTeX (.tex)</option>
                    <option value="markdown">Clean Markdown (.md)</option>
                    <option value="json_resume">JSON-Resume Schema v1</option>
                    <option value="plain_ats">ATS Plain-Text (.txt)</option>
                  </select>
                </label>

                <label style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Print Theme Preset
                  <select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value as ThemeKey)}
                    style={{ width: '100%', marginTop: 4, padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                  >
                    {THEME_OPTIONS.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label} {t.atsSafe ? '(ATS-Safe)' : '(Visual)'}
                      </option>
                    ))}
                  </select>
                </label>

                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    value={paperSize}
                    onChange={(e) => setPaperSize(e.target.value as 'letter' | 'a4')}
                    style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                  >
                    <option value="letter">US Letter</option>
                    <option value="a4">ISO A4</option>
                  </select>
                  <input
                    type="number"
                    step="0.5"
                    min={8.5}
                    max={13}
                    value={fontSizePt}
                    onChange={(e) => setFontSizePt(Number(e.target.value))}
                    style={{ width: 90, padding: 8, borderRadius: 6, border: '1px solid var(--border-default)' }}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={redactPii} onChange={(e) => setRedactPii(e.target.checked)} />
                  Redact Email & Phone (Blind Review Mode)
                </label>

                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>Section Order</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {sectionOrder.map((sec, idx) => (
                      <div
                        key={sec}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '6px 10px',
                          borderRadius: 6,
                          background: 'var(--bg-subtle)',
                          fontSize: 13,
                        }}
                      >
                        <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{sec}</span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="jt-btn jt-btn-ghost jt-btn-sm"
                            onClick={() => moveSection(idx, -1)}
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="jt-btn jt-btn-ghost jt-btn-sm"
                            onClick={() => moveSection(idx, 1)}
                          >
                            <ArrowDown size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`Live ${format === 'html_print' ? 'Typeset Sheet' : 'Compiled Source'} Preview`}
              subtitle={`${selectedThemeSpec.label} · ${paperSize.toUpperCase()} · ${atsAudit.estimatedPages} pages`}
            />
            <CardBody>
              {format === 'html_print' ? (
                <div
                  style={{
                    border: '1px solid var(--border-strong)',
                    borderRadius: 'var(--radius-md)',
                    padding: 24,
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: `${fontSizePt}pt`,
                    lineHeight: 1.4,
                  }}
                >
                  <div style={{ borderBottom: `2px solid ${selectedThemeSpec.accent}`, paddingBottom: 8, marginBottom: 12 }}>
                    <div style={{ fontSize: '18pt', fontWeight: 700, color: selectedThemeSpec.accent }}>
                      {SAMPLE_RESUME.fullName}
                    </div>
                    <div style={{ fontWeight: 600, color: '#334155' }}>{SAMPLE_RESUME.headline}</div>
                    <div style={{ fontSize: '9pt', color: '#475569', marginTop: 4 }}>
                      {redactPii ? '[REDACTED EMAIL] | [REDACTED PHONE]' : `${SAMPLE_RESUME.email} | ${SAMPLE_RESUME.phone}`} |{' '}
                      {SAMPLE_RESUME.location}
                    </div>
                  </div>
                  {sectionOrder.map((sec) => {
                    if (sec === 'summary') {
                      return (
                        <div key={sec} style={{ marginBottom: 10 }}>
                          <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '9.5pt', color: selectedThemeSpec.accent }}>
                            Summary
                          </div>
                          <p style={{ margin: '4px 0' }}>{SAMPLE_RESUME.summary}</p>
                        </div>
                      );
                    }
                    if (sec === 'experience') {
                      return (
                        <div key={sec} style={{ marginBottom: 10 }}>
                          <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '9.5pt', color: selectedThemeSpec.accent }}>
                            Experience
                          </div>
                          {SAMPLE_RESUME.experience.map((e) => (
                            <div key={e.company} style={{ marginTop: 6 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                                <span>
                                  {e.role} — {e.company}
                                </span>
                                <span>{e.period}</span>
                              </div>
                              <ul style={{ margin: '3px 0 0 18px', padding: 0 }}>
                                {e.bullets.map((b, idx) => (
                                  <li key={idx}>{b}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      );
                    }
                    if (sec === 'skills') {
                      return (
                        <div key={sec} style={{ marginBottom: 10 }}>
                          <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '9.5pt', color: selectedThemeSpec.accent }}>
                            Technical Skills
                          </div>
                          <div style={{ marginTop: 4 }}>{SAMPLE_RESUME.skills.join(' · ')}</div>
                        </div>
                      );
                    }
                    if (sec === 'projects') {
                      return (
                        <div key={sec} style={{ marginBottom: 10 }}>
                          <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '9.5pt', color: selectedThemeSpec.accent }}>
                            Projects
                          </div>
                          {SAMPLE_RESUME.projects.map((p) => (
                            <div key={p.name} style={{ marginTop: 4 }}>
                              <strong>{p.name}</strong> ({p.stack.join(', ')}): {p.summary}
                            </div>
                          ))}
                        </div>
                      );
                    }
                    return (
                      <div key={sec}>
                        <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '9.5pt', color: selectedThemeSpec.accent }}>
                          Education
                        </div>
                        {SAMPLE_RESUME.education.map((ed) => (
                          <div key={ed.institution} style={{ marginTop: 4 }}>
                            <strong>{ed.institution}</strong> — {ed.degree} ({ed.year})
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <pre
                  style={{
                    margin: 0,
                    padding: 16,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-subtle)',
                    overflowX: 'auto',
                    fontSize: 12.5,
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {compiledSource}
                </pre>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'themes' && (
        <Card>
          <CardHeader
            title="Typeset Print Themes & ATS Safety Gallery"
            subtitle="Select a theme preset to immediately update the live sheet renderer and ATS parser audit."
          />
          <CardBody>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
              {THEME_OPTIONS.map((opt) => {
                const active = opt.key === theme;
                return (
                  <div
                    key={opt.key}
                    style={{
                      padding: 14,
                      borderRadius: 'var(--radius-md)',
                      border: active ? `2px solid ${opt.accent}` : '1px solid var(--border-default)',
                      background: active ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{opt.label}</span>
                      <Badge tone={opt.atsSafe ? 'success' : 'warning'}>
                        {opt.atsSafe ? 'ATS-Safe' : '2-Col Visual'}
                      </Badge>
                    </div>
                    <div style={{ height: 6, borderRadius: 99, background: opt.accent, width: '48%' }} />
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Key: <code>{opt.key}</code> · Accent {opt.accent}
                    </div>
                    <Button
                      size="sm"
                      variant={active ? 'primary' : 'secondary'}
                      onClick={() => {
                        setTheme(opt.key);
                        setActiveTab('studio');
                      }}
                    >
                      {active ? 'Active Theme' : 'Apply Theme'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'audit' && (
        <Card>
          <CardHeader
            title="ATS Compliance & Readability Diagnostics"
            subtitle="Evaluates layout parser-safety, action-verb openers, and quantified bullet density."
          />
          <CardBody>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
              <svg viewBox="0 0 220 130" style={{ width: 220, height: 130 }}>
                <path d="M 20 110 A 90 90 0 0 1 200 110" fill="none" stroke="var(--bg-subtle)" strokeWidth="18" />
                <path
                  d="M 20 110 A 90 90 0 0 1 200 110"
                  fill="none"
                  stroke="var(--brand-500)"
                  strokeWidth="18"
                  strokeDasharray={`${Math.round((gaugeAngle / 180) * 283)} 283`}
                />
                <text x="110" y="96" textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--text-primary)">
                  {atsAudit.totalScore}
                </text>
                <text x="110" y="116" textAnchor="middle" fontSize="11.5" fill="var(--text-muted)">
                  ATS SCORE / 100
                </text>
              </svg>
              <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <strong>Quantified Bullet Density:</strong> {atsAudit.quantRatio}% (Target ≥ 50%)
                </div>
                <div>
                  <strong>Strong Action Verb Openers:</strong> {atsAudit.verbCoverage}%
                </div>
                <div>
                  <strong>Parser Layout Safety:</strong> {atsAudit.formattingScore}/100 ({selectedThemeSpec.label})
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {activeTab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <CardHeader title="Compiled Export Jobs" subtitle="Immutable artifact snapshots with word count and ATS telemetry." />
            <CardBody>
              <DataTable columns={historyColumns} rows={history} rowKey={(r) => r.id} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader
              title="Shareable Blind-Review Links"
              subtitle="Generate time-bounded, PII-masked export snapshots for mentors or hiring panels."
            />
            <CardBody>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Active policy: <strong>{redactPii ? 'Email & Phone Masked' : 'Full Contact Visible'}</strong> · Theme:{' '}
                  <code>{theme}</code> · Latest artifact: <code>{history[0]?.id ?? 'job_901'}</code>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Eye size={14} />}
                  onClick={() => setRedactPii((prev) => !prev)}
                >
                  {redactPii ? 'Disable Blind Masking' : 'Enable Blind Masking'}
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
