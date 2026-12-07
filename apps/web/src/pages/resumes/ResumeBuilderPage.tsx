import { useState } from 'react';
import { ArrowDown, ArrowUp, Download, FileText, GitCompare } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';

export type ResumeSectionKey = 'summary' | 'experience' | 'projects' | 'education' | 'skills' | 'certifications';

export interface ResumeBuilderState {
  title: string;
  templateKey: 'ats_classic' | 'modern_tech' | 'executive_clean' | 'academic_cv';
  fullName: string;
  headline: string;
  summary: string;
  sectionOrder: ResumeSectionKey[];
  skillsCsv: string;
  experienceBullets: string;
}

export function computeResumeLineDiff(prevText: string, nextText: string) {
  const prevLines = new Set(prevText.split('\n').map((l) => l.trim()).filter(Boolean));
  const nextLines = new Set(nextText.split('\n').map((l) => l.trim()).filter(Boolean));
  return {
    added: [...nextLines].filter((l) => !prevLines.has(l)),
    removed: [...prevLines].filter((l) => !nextLines.has(l)),
  };
}

export function ResumeBuilderPage({
  initialState = {
    title: 'Backend & Distributed Systems CV',
    templateKey: 'ats_classic',
    fullName: 'Avinash',
    headline: 'Senior Software Engineer',
    summary: 'Experienced full-stack engineer focused on TypeScript, Node.js, React, and scalable APIs.',
    sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills', 'certifications'],
    skillsCsv: 'TypeScript, Node.js, React, SQLite, PostgreSQL, Python, Docker',
    experienceBullets: 'Reduced API p99 latency by 42% through query indexing\nBuilt RBAC and TOTP MFA auth pipeline',
  },
}: {
  initialState?: ResumeBuilderState;
}) {
  const { pushToast } = useToast();
  const [state, setState] = useState<ResumeBuilderState>(initialState);
  const [baselineSnapshot, setBaselineSnapshot] = useState(
    `${initialState.headline}\n${initialState.summary}\n${initialState.skillsCsv}\n${initialState.experienceBullets}`
  );
  const [showDiff, setShowDiff] = useState(false);

  function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= state.sectionOrder.length) return;
    const next = [...state.sectionOrder];
    const temp = next[index]!;
    next[index] = next[target]!;
    next[target] = temp;
    setState({ ...state, sectionOrder: next });
  }

  function saveVersionSnapshot() {
    setBaselineSnapshot(
      `${state.headline}\n${state.summary}\n${state.skillsCsv}\n${state.experienceBullets}`
    );
    pushToast({ title: 'Saved new resume version snapshot', tone: 'success' });
  }

  const currentSnapshot = `${state.headline}\n${state.summary}\n${state.skillsCsv}\n${state.experienceBullets}`;
  const diff = computeResumeLineDiff(baselineSnapshot, currentSnapshot);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 18, alignItems: 'start' }}>
      <Card>
        <CardHeader
          title="Interactive Resume Builder"
          subtitle="Configure ATS template, reorder sections, and track version diffs."
          actions={
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="secondary" leftIcon={<GitCompare size={14} />} onClick={() => setShowDiff(!showDiff)}>
                {showDiff ? 'Hide Diff' : 'Version Diff'}
              </Button>
              <Button size="sm" onClick={saveVersionSnapshot}>
                Save Version
              </Button>
            </div>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Input
                label="Resume Title"
                value={state.title}
                onChange={(e) => setState({ ...state, title: e.target.value })}
              />
              <Select
                label="ATS Template"
                value={state.templateKey}
                onChange={(e) =>
                  setState({
                    ...state,
                    templateKey: e.target.value as ResumeBuilderState['templateKey'],
                  })
                }
                options={[
                  { label: 'ATS Classic', value: 'ats_classic' },
                  { label: 'Modern Tech', value: 'modern_tech' },
                  { label: 'Executive Clean', value: 'executive_clean' },
                  { label: 'Academic CV', value: 'academic_cv' },
                ]}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Input
                label="Full Name"
                value={state.fullName}
                onChange={(e) => setState({ ...state, fullName: e.target.value })}
              />
              <Input
                label="Target Headline"
                value={state.headline}
                onChange={(e) => setState({ ...state, headline: e.target.value })}
              />
            </div>

            <Textarea
              label="Executive Summary"
              rows={3}
              value={state.summary}
              onChange={(e) => setState({ ...state, summary: e.target.value })}
            />

            <Textarea
              label="Experience Impact Bullets (one per line)"
              rows={4}
              value={state.experienceBullets}
              onChange={(e) => setState({ ...state, experienceBullets: e.target.value })}
            />

            <Input
              label="Skills (comma separated)"
              value={state.skillsCsv}
              onChange={(e) => setState({ ...state, skillsCsv: e.target.value })}
            />

            <div>
              <div className="jt-label" style={{ marginBottom: 6 }}>
                Section Order
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {state.sectionOrder.map((sec, idx) => (
                  <div
                    key={sec}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 8px',
                      borderRadius: 6,
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 500 }}>{sec}</span>
                    <button
                      type="button"
                      className="jt-btn jt-btn-ghost jt-btn-sm"
                      style={{ padding: 2 }}
                      aria-label={`Move ${sec} up`}
                      onClick={() => moveSection(idx, -1)}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      className="jt-btn jt-btn-ghost jt-btn-sm"
                      style={{ padding: 2 }}
                      aria-label={`Move ${sec} down`}
                      onClick={() => moveSection(idx, 1)}
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card>
          <CardHeader
            title="Live ATS Preview"
            subtitle={`Template: ${state.templateKey}`}
            actions={
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Download size={14} />}
                onClick={() => pushToast({ title: 'Resume ready for PDF / Markdown export', tone: 'info' })}
              >
                Export PDF / MD
              </Button>
            }
          />
          <CardBody>
            <div style={{ border: '1px solid var(--border-default)', borderRadius: 8, padding: 18 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>{state.fullName}</h2>
              <div style={{ color: 'var(--brand-600)', fontWeight: 600, marginBottom: 10 }}>
                {state.headline}
              </div>

              {state.sectionOrder.map((sec) => {
                if (sec === 'summary') {
                  return (
                    <div key={sec} style={{ marginBottom: 12 }}>
                      <strong style={{ textTransform: 'uppercase', fontSize: 11.5 }}>Summary</strong>
                      <p style={{ margin: '4px 0 0', fontSize: 13 }}>{state.summary}</p>
                    </div>
                  );
                }
                if (sec === 'experience') {
                  return (
                    <div key={sec} style={{ marginBottom: 12 }}>
                      <strong style={{ textTransform: 'uppercase', fontSize: 11.5 }}>Experience</strong>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                        {state.experienceBullets
                          .split('\n')
                          .filter(Boolean)
                          .map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                      </ul>
                    </div>
                  );
                }
                if (sec === 'skills') {
                  return (
                    <div key={sec} style={{ marginBottom: 12 }}>
                      <strong style={{ textTransform: 'uppercase', fontSize: 11.5 }}>Skills</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                        {state.skillsCsv
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((s) => (
                            <Badge key={s} tone="neutral">
                              {s}
                            </Badge>
                          ))}
                      </div>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </CardBody>
        </Card>

        {showDiff && (
          <Card>
            <CardHeader title="Version Diff vs Saved Baseline" actions={<FileText size={16} />} />
            <CardBody>
              {diff.added.length === 0 && diff.removed.length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>No uncommitted edits since last saved version.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  {diff.added.map((l, idx) => (
                    <div key={`a-${idx}`} style={{ color: 'var(--success-text)' }}>
                      + {l}
                    </div>
                  ))}
                  {diff.removed.map((l, idx) => (
                    <div key={`r-${idx}`} style={{ color: 'var(--danger-text)' }}>
                      - {l}
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
