import { useState, type FormEvent } from 'react';
import { CheckSquare, Clock, Plus, Target } from 'lucide-react';
import type { SkillProficiency } from '@jobtrack/shared';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader, StatCard } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';

export interface UserSkillItem {
  id: string;
  skillName: string;
  proficiency: SkillProficiency;
  yearsExperience: number;
}

export interface RoadmapMilestoneItem {
  id: string;
  weekNumber: number;
  title: string;
  skillTag: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export function SkillsRoadmapPage({
  initialSkills = [
    { id: 's1', skillName: 'TypeScript', proficiency: 'advanced', yearsExperience: 3 },
    { id: 's2', skillName: 'React', proficiency: 'advanced', yearsExperience: 2.5 },
    { id: 's3', skillName: 'PostgreSQL', proficiency: 'intermediate', yearsExperience: 2 },
  ],
  initialMilestones = [
    { id: 'm1', weekNumber: 1, title: 'Distributed Locking & Consensus', skillTag: 'System Design', status: 'completed' },
    { id: 'm2', weekNumber: 2, title: 'PostgreSQL Indexing & Query Plans', skillTag: 'PostgreSQL', status: 'in_progress' },
    { id: 'm3', weekNumber: 3, title: 'Containerized Worker Queues', skillTag: 'Docker', status: 'pending' },
  ],
}: {
  initialSkills?: UserSkillItem[];
  initialMilestones?: RoadmapMilestoneItem[];
}) {
  const [skills, setSkills] = useState<UserSkillItem[]>(initialSkills);
  const [milestones, setMilestones] = useState<RoadmapMilestoneItem[]>(initialMilestones);
  const [newSkill, setNewSkill] = useState('');
  const [newProf, setNewProf] = useState<SkillProficiency>('intermediate');
  const [studyMinutes, setStudyMinutes] = useState(180);
  const [sessionTopic, setSessionTopic] = useState('');
  const [sessionDuration, setSessionDuration] = useState('45');

  const completedCount = milestones.filter((m) => m.status === 'completed').length;
  const roadmapProgress = milestones.length === 0 ? 0 : Math.round((completedCount / milestones.length) * 100);

  function addSkill(e: FormEvent) {
    e.preventDefault();
    if (!newSkill.trim()) return;
    setSkills((prev) => [
      ...prev,
      { id: `s_${Date.now()}`, skillName: newSkill.trim(), proficiency: newProf, yearsExperience: 1 },
    ]);
    setNewSkill('');
  }

  function toggleMilestone(id: string) {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, status: m.status === 'completed' ? 'pending' : 'completed' } : m
      )
    );
  }

  function logStudy(e: FormEvent) {
    e.preventDefault();
    const mins = Number(sessionDuration) || 0;
    if (!sessionTopic.trim() || mins <= 0) return;
    setStudyMinutes((prev) => prev + mins);
    setSessionTopic('');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="jt-grid-stats">
        <StatCard label="Tracked Skills" value={skills.length} icon={<Target size={18} />} />
        <StatCard label="Roadmap Completion" value={`${roadmapProgress}%`} icon={<CheckSquare size={18} />} />
        <StatCard
          label="Logged Study Time"
          value={`${(studyMinutes / 60).toFixed(1)} hrs`}
          delta={`${studyMinutes} minutes total`}
          icon={<Clock size={18} />}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card>
          <CardHeader title="Skills Matrix & Target Role Readiness" />
          <CardBody>
            <form onSubmit={addSkill} style={{ display: 'flex', gap: 8, marginBottom: 14, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <Input label="Skill Name" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} placeholder="Kubernetes" />
              </div>
              <Select
                label="Proficiency"
                value={newProf}
                onChange={(e) => setNewProf(e.target.value as SkillProficiency)}
                options={[
                  { label: 'Beginner', value: 'beginner' },
                  { label: 'Intermediate', value: 'intermediate' },
                  { label: 'Advanced', value: 'advanced' },
                  { label: 'Expert', value: 'expert' },
                ]}
              />
              <Button size="sm" type="submit" leftIcon={<Plus size={14} />}>
                Add
              </Button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {skills.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: 10,
                    borderRadius: 6,
                    background: 'var(--bg-subtle)',
                  }}
                >
                  <strong>{s.skillName}</strong>
                  <Badge tone={s.proficiency === 'advanced' || s.proficiency === 'expert' ? 'success' : 'info'}>
                    {s.proficiency}
                  </Badge>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Career Roadmap Milestones" subtitle={`${completedCount}/${milestones.length} completed`} />
          <CardBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              {milestones.map((m) => (
                <label
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    borderRadius: 6,
                    background: 'var(--bg-subtle)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <input
                      type="checkbox"
                      checked={m.status === 'completed'}
                      onChange={() => toggleMilestone(m.id)}
                    />
                    <span>
                      <strong>Week {m.weekNumber}:</strong> {m.title}
                    </span>
                  </div>
                  <Badge tone={m.status === 'completed' ? 'success' : 'neutral'}>{m.skillTag}</Badge>
                </label>
              ))}
            </div>

            <form onSubmit={logStudy} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <Input label="Log Study Topic" value={sessionTopic} onChange={(e) => setSessionTopic(e.target.value)} />
              </div>
              <div style={{ width: 100 }}>
                <Input label="Minutes" type="number" value={sessionDuration} onChange={(e) => setSessionDuration(e.target.value)} />
              </div>
              <Button size="sm" type="submit">
                Log
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
