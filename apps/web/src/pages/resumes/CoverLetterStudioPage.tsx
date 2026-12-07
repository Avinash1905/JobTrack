import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';

export function CoverLetterStudioPage() {
  const [companyName, setCompanyName] = useState('Stripe');
  const [roleTitle, setRoleTitle] = useState('Senior Backend Engineer');
  const [tone, setTone] = useState<'professional' | 'enthusiastic' | 'concise' | 'technical'>('technical');
  const [draft, setDraft] = useState(
    'Dear Stripe Hiring Team,\n\nI am excited to apply for the Senior Backend Engineer position. My experience building distributed TypeScript APIs and resilient SQLite/PostgreSQL services aligns strongly with your infrastructure roadmap.'
  );

  function regenerateTemplate() {
    const opener =
      tone === 'enthusiastic'
        ? `I am thrilled to apply for the ${roleTitle} position at ${companyName}!`
        : tone === 'concise'
          ? `Please accept my application for ${roleTitle} at ${companyName}.`
          : `I am pleased to submit my application for ${roleTitle} at ${companyName}.`;
    setDraft(
      `Dear ${companyName} Hiring Team,\n\n${opener}\n\nAcross my recent engineering projects, I have designed modular services, automated CI test suites, and optimized query performance for production workloads.\n\nBest regards,\nAvinash`
    );
  }

  return (
    <Card>
      <CardHeader
        title="Cover Letter Studio"
        subtitle="Generate and refine role-tailored cover letters."
        actions={
          <Button size="sm" leftIcon={<Sparkles size={14} />} onClick={regenerateTemplate}>
            Generate Draft
          </Button>
        }
      />
      <CardBody>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 14 }}>
          <Input label="Company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Input label="Role Title" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
          <Select
            label="Tone"
            value={tone}
            onChange={(e) => setTone(e.target.value as typeof tone)}
            options={[
              { label: 'Technical', value: 'technical' },
              { label: 'Professional', value: 'professional' },
              { label: 'Enthusiastic', value: 'enthusiastic' },
              { label: 'Concise', value: 'concise' },
            ]}
          />
        </div>
        <Textarea label="Markdown Body" rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} />
      </CardBody>
    </Card>
  );
}
