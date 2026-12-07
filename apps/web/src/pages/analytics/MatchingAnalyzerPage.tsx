import { useState } from 'react';
import { CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Textarea } from '../../components/ui/Input';

export function computeLocalMatchPreview(resumeText: string, jdText: string) {
  const norm = (s: string) =>
    new Set(
      (s.toLowerCase().match(/[a-z0-9+#.]{2,}/g) ?? []).filter(
        (w) => !['with', 'that', 'this', 'from', 'have', 'your', 'and', 'the', 'for'].includes(w)
      )
    );
  const resSet = norm(resumeText);
  const jdSet = norm(jdText);
  const matched = [...jdSet].filter((w) => resSet.has(w)).sort();
  const missing = [...jdSet].filter((w) => !resSet.has(w)).sort();
  const score = jdSet.size === 0 ? 0 : Math.round((matched.length / jdSet.size) * 100);
  return { score, matched, missing };
}

export function MatchingAnalyzerPage() {
  const [resumeText, setResumeText] = useState(
    'Senior Full-Stack Engineer experienced in TypeScript, React, Node.js, PostgreSQL, Docker, and Distributed Systems. Architected APIs cutting p99 latency by 45%.'
  );
  const [jdText, setJdText] = useState(
    'Seeking Senior Engineer with TypeScript, PostgreSQL, Kubernetes, Distributed Systems, and GraphQL experience.'
  );
  const [result, setResult] = useState(() =>
    computeLocalMatchPreview(
      'Senior Full-Stack Engineer experienced in TypeScript, React, Node.js, PostgreSQL, Docker, and Distributed Systems.',
      'Seeking Senior Engineer with TypeScript, PostgreSQL, Kubernetes, Distributed Systems, and GraphQL experience.'
    )
  );

  function runMatch() {
    setResult(computeLocalMatchPreview(resumeText, jdText));
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="jt-grid-stats">
        <StatCard label="JD Keyword Match" value={`${result.score}%`} icon={<Sparkles size={18} />} />
        <StatCard label="Matched Keywords" value={result.matched.length} icon={<CheckCircle2 size={18} />} />
        <StatCard label="Missing Keywords" value={result.missing.length} icon={<XCircle size={18} />} />
      </div>

      <Card>
        <CardHeader
          title="AI Resume & Job Description Match Analyzer"
          subtitle="Compare your resume content directly against a target job description."
          actions={
            <Button size="sm" leftIcon={<Sparkles size={14} />} onClick={runMatch}>
              Run Match Analysis
            </Button>
          }
        />
        <CardBody>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Textarea
              label="Resume Text"
              rows={8}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
            />
            <Textarea
              label="Target Job Description"
              rows={8}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 18 }}>
            <div>
              <strong style={{ fontSize: 13 }}>Matched Terms</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {result.matched.map((k) => (
                  <Badge key={k} tone="success">
                    {k}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <strong style={{ fontSize: 13 }}>Missing / Recommended Terms</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {result.missing.map((k) => (
                  <Badge key={k} tone="warning">
                    {k}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
