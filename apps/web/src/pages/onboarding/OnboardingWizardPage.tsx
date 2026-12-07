import React, { useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

type TargetPersona = 'job_seeker' | 'student' | 'recruiter' | 'placement_officer';

export const OnboardingWizardPage: React.FC = () => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [persona, setPersona] = useState<TargetPersona>('job_seeker');
  const [targetRole, setTargetRole] = useState('Full-Stack Software Engineer');
  const [targetCities, setTargetCities] = useState('Bengaluru, Remote');
  const [weeklyAppsGoal, setWeeklyAppsGoal] = useState(10);
  const [completed, setCompleted] = useState(false);

  const PERSONA_CARDS: Array<{ id: TargetPersona; title: string; subtitle: string }> = [
    { id: 'job_seeker', title: 'Experienced Job Seeker', subtitle: 'Track pipeline, offers, and AI ATS match.' },
    { id: 'student', title: 'University Student', subtitle: 'Prepare for campus drives, STAR interviews & roadmaps.' },
    { id: 'recruiter', title: 'Hiring Recruiter', subtitle: 'Post jobs, grade assessments & run committee scorecards.' },
    { id: 'placement_officer', title: 'Placement Cell Coordinator', subtitle: 'Manage drives, cohort CGPA eligibility & analytics.' },
  ];

  return (
    <Card>
      <CardHeader
        title={`Workspace Setup Wizard — Step ${step} of 3`}
        subtitle="Tailor default dashboards, goal alerts, and career templates to your role"
      />
      <CardBody>
        {step === 1 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {PERSONA_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => setPersona(card.id)}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  textAlign: 'left',
                  cursor: 'pointer',
                  background: 'transparent',
                  border: persona === card.id ? '2px solid #2563eb' : '1px solid var(--jt-border, #cbd5e1)',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{card.title}</div>
                <div style={{ fontSize: 12, opacity: 0.75 }}>{card.subtitle}</div>
              </button>
            ))}
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'grid', gap: 12, maxWidth: 460 }}>
            <label style={{ fontSize: 13 }}>
              Primary Target Role / Scope
              <input
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                style={{ width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>
            <label style={{ fontSize: 13 }}>
              Preferred Hubs or Remote Regions
              <input
                value={targetCities}
                onChange={(e) => setTargetCities(e.target.value)}
                style={{ width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>
            <label style={{ fontSize: 13 }}>
              Weekly Activity Goal
              <input
                type="number"
                value={weeklyAppsGoal}
                onChange={(e) => setWeeklyAppsGoal(Number(e.target.value))}
                style={{ width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
            <div><strong>Selected Persona:</strong> {persona}</div>
            <div><strong>Target Role:</strong> {targetRole}</div>
            <div><strong>Preferred Hubs:</strong> {targetCities}</div>
            <div><strong>Weekly Target:</strong> {weeklyAppsGoal} milestones</div>
            {completed && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#059669', fontWeight: 700, marginTop: 8 }}>
                <CheckCircle2 size={16} /> Preferences applied! Your workspace is tailored.
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            style={{ padding: '8px 14px' }}
          >
            Back
          </button>
          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px', fontWeight: 600 }}
            >
              Continue <ChevronRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCompleted(true)}
              style={{ padding: '8px 16px', fontWeight: 600, background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6 }}
            >
              Finish Onboarding
            </button>
          )}
        </div>
      </CardBody>
    </Card>
  );
};
