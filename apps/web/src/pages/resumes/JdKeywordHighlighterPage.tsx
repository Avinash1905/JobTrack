import React, { useMemo, useState } from 'react';
import {
  computeSkillOverlapWithAliases,
  expandRelatedSkills,
  extractSkillsFromText,
} from '@jobtrack/shared';
import { CheckCircle2, PlusCircle, Sparkles, XCircle } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

const DEFAULT_RESUME = `Senior Full-Stack Engineer
Built high-throughput REST APIs using TypeScript, Node.js, React, PostgreSQL, and Docker.
Reduced API tail latency by 38% and mentored 4 junior engineers.`;

const DEFAULT_JD = `We are hiring a Staff Backend / Platform Engineer.
Requirements:
- Strong TypeScript, Go, or Python backend experience
- Deep knowledge of PostgreSQL, Redis, Docker, Kubernetes (k8s), and Terraform
- Experience building GraphQL or gRPC microservices on AWS`;

export const JdKeywordHighlighterPage: React.FC = () => {
  const [resumeText, setResumeText] = useState(DEFAULT_RESUME);
  const [jdText, setJdText] = useState(DEFAULT_JD);

  const analysis = useMemo(() => {
    const resumeSkills = extractSkillsFromText(resumeText);
    const jdSkills = extractSkillsFromText(jdText);
    const overlap = computeSkillOverlapWithAliases(resumeSkills, jdSkills);
    const adjacentSuggestions = expandRelatedSkills(resumeSkills, 6);
    const wordCount = resumeText.trim().split(/\s+/).filter(Boolean).length;

    return {
      resumeSkills,
      jdSkills,
      overlap,
      adjacentSuggestions,
      wordCount,
    };
  }, [resumeText, jdText]);

  const appendMissingSkillBullet = (skill: string) => {
    setResumeText((prev) => `${prev.trimEnd()}\n- Applied ${skill} in production systems delivering measurable reliability gains.`);
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <Card>
        <CardHeader
          title="Live Resume vs JD Keyword Highlighter"
          subtitle="Canonicalizes skill aliases (ts -> TypeScript, k8s -> Kubernetes) in real time"
          actions={
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <strong style={{ fontSize: 20, color: analysis.overlap.weightedScore >= 70 ? '#059669' : '#d97706' }}>
                {analysis.overlap.weightedScore}% Fit
              </strong>
              <span style={{ fontSize: 12, opacity: 0.7 }}>{analysis.wordCount} words</span>
            </div>
          }
        />
        <CardBody>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
                Resume Content
              </label>
              <textarea
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                rows={11}
                style={{
                  width: '100%',
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--jt-border, #cbd5e1)',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
                Target Job Description
              </label>
              <textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={11}
                style={{
                  width: '100%',
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--jt-border, #cbd5e1)',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              />
            </div>
          </div>
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <Card>
          <CardHeader title={`Matched Skills (${analysis.overlap.matched.length})`} />
          <CardBody>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {analysis.overlap.matched.map((skill) => (
                <span
                  key={skill}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: '#dcfce7',
                    color: '#166534',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <CheckCircle2 size={13} />
                  {skill}
                </span>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={`Missing JD Keywords (${analysis.overlap.missing.length})`} />
          <CardBody>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {analysis.overlap.missing.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => appendMissingSkillBullet(skill)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: '#fee2e2',
                    color: '#991b1b',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <XCircle size={13} />
                  {skill}
                  <PlusCircle size={12} />
                </button>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Adjacent High-ROI Skills" />
          <CardBody>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {analysis.adjacentSuggestions.map((skill) => (
                <span
                  key={skill}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: '#eff6ff',
                    color: '#1e40af',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <Sparkles size={12} />
                  {skill}
                </span>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
};
