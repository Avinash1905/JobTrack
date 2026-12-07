import { useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, ClipboardList, Download, MessageSquare, Plus } from 'lucide-react';
import { Badge, StatusPill } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export interface InterviewScheduleItem {
  id: string;
  companyName: string;
  roleTitle: string;
  roundName: string;
  interviewType: string;
  status: string;
  scheduledStart: string;
  locationOrLink: string;
}

export interface PrepQuestionItem {
  id: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questionText: string;
  keyPoints: string[];
  practiceCount: number;
}

export interface StarStoryItem {
  id: string;
  title: string;
  competency: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  strengthScore: number;
}

export function InterviewsPrepPage({
  initialInterviews = [
    {
      id: 'int_1',
      companyName: 'Stripe',
      roleTitle: 'Backend Engineer',
      roundName: 'System Design',
      interviewType: 'system_design',
      status: 'scheduled',
      scheduledStart: '2026-12-16T15:00:00Z',
      locationOrLink: 'https://meet.example.com/stripe',
    },
  ],
  initialQuestions = [
    {
      id: 'q1',
      category: 'system_design',
      difficulty: 'hard',
      questionText: 'Design an idempotent payment processing gateway.',
      keyPoints: ['Idempotency keys', 'Double-entry ledger', 'Outbox pattern'],
      practiceCount: 2,
    },
    {
      id: 'q2',
      category: 'behavioral',
      difficulty: 'medium',
      questionText: 'Tell me about a complex technical disagreement you resolved.',
      keyPoints: ['Data-driven RFC', 'Tradeoff alignment', 'Measured outcome'],
      practiceCount: 1,
    },
  ],
}: {
  initialInterviews?: InterviewScheduleItem[];
  initialQuestions?: PrepQuestionItem[];
}) {
  const { pushToast } = useToast();
  const [tab, setTab] = useState<'schedule' | 'questions' | 'star' | 'rubric'>('schedule');
  const [interviews, setInterviews] = useState<InterviewScheduleItem[]>(initialInterviews);
  const [questions, setQuestions] = useState<PrepQuestionItem[]>(initialQuestions);
  const [stories, setStories] = useState<StarStoryItem[]>([
    {
      id: 'str_1',
      title: 'Zero-Downtime Database Cutover',
      competency: 'Ownership',
      situation: 'Legacy auth table reached lock saturation during peak traffic.',
      task: 'Migrate 12M rows to partitioned schema without downtime.',
      action: 'Implemented dual-write triggers, background chunked backfill, and canary read verification.',
      result: 'Cut p99 auth latency by 54% with zero dropped requests.',
      strengthScore: 95,
    },
  ]);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [roundName, setRoundName] = useState('');
  const [scheduledStart, setScheduledStart] = useState('2026-12-20T14:00');
  const [catFilter, setCatFilter] = useState('');

  // STAR story draft
  const [storyTitle, setStoryTitle] = useState('');
  const [competency, setCompetency] = useState('Leadership');
  const [situation, setSituation] = useState('');
  const [task, setTask] = useState('');
  const [action, setAction] = useState('');
  const [result, setResult] = useState('');

  // Rubric state
  const [rubricTopic, setRubricTopic] = useState('Distributed Rate Limiter');
  const [psScore, setPsScore] = useState(4);
  const [commScore, setCommScore] = useState(4);
  const [techScore, setTechScore] = useState(5);
  const [qualityScore, setQualityScore] = useState(4);
  const rubricAvg = ((psScore + commScore + techScore + qualityScore) / 4).toFixed(2);

  function addInterview(e: FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) return;
    setInterviews((prev) => [
      ...prev,
      {
        id: `int_${Date.now()}`,
        companyName: companyName.trim(),
        roleTitle: roleTitle.trim() || 'Software Engineer',
        roundName: roundName.trim() || 'Technical Screen',
        interviewType: 'technical_phone',
        status: 'scheduled',
        scheduledStart,
        locationOrLink: 'Video Call',
      },
    ]);
    setScheduleOpen(false);
    setCompanyName('');
    setRoleTitle('');
    setRoundName('');
    pushToast({ title: 'Interview scheduled', tone: 'success' });
  }

  function addStarStory(e: FormEvent) {
    e.preventDefault();
    if (!storyTitle.trim()) return;
    setStories((prev) => [
      {
        id: `str_${Date.now()}`,
        title: storyTitle.trim(),
        competency,
        situation,
        task,
        action,
        result,
        strengthScore: action.length > 60 && /\d/.test(result) ? 90 : 70,
      },
      ...prev,
    ]);
    setStoryTitle('');
    setSituation('');
    setTask('');
    setAction('');
    setResult('');
    pushToast({ title: 'STAR story saved', tone: 'success' });
  }

  const visibleQuestions = questions.filter((q) => !catFilter || q.category === catFilter);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Interview Scheduling & Prep Studio"
          subtitle="Manage upcoming interview rounds, question banks, STAR stories, and mock rubrics."
          actions={
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Download size={14} />}
                onClick={() => pushToast({ title: 'ICS calendar feed ready', tone: 'info' })}
              >
                Export .ICS
              </Button>
              <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setScheduleOpen(true)}>
                Schedule Round
              </Button>
            </div>
          }
        />
        <CardBody>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            <Button size="sm" variant={tab === 'schedule' ? 'primary' : 'secondary'} onClick={() => setTab('schedule')}>
              <Calendar size={14} /> Schedule ({interviews.length})
            </Button>
            <Button size="sm" variant={tab === 'questions' ? 'primary' : 'secondary'} onClick={() => setTab('questions')}>
              <ClipboardList size={14} /> Question Bank ({questions.length})
            </Button>
            <Button size="sm" variant={tab === 'star' ? 'primary' : 'secondary'} onClick={() => setTab('star')}>
              <MessageSquare size={14} /> STAR Stories ({stories.length})
            </Button>
            <Button size="sm" variant={tab === 'rubric' ? 'primary' : 'secondary'} onClick={() => setTab('rubric')}>
              <CheckCircle2 size={14} /> Mock Rubric ({rubricAvg}/5)
            </Button>
          </div>

          {tab === 'schedule' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {interviews.map((iv) => (
                <div
                  key={iv.id}
                  style={{
                    padding: 14,
                    borderRadius: 8,
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {iv.companyName} — {iv.roundName}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {iv.roleTitle} • {iv.scheduledStart} • {iv.locationOrLink}
                    </div>
                  </div>
                  <StatusPill status={iv.status} />
                </div>
              ))}
            </div>
          )}

          {tab === 'questions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ maxWidth: 240 }}>
                <Select
                  label="Category Filter"
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  options={[
                    { label: 'All Categories', value: '' },
                    { label: 'System Design', value: 'system_design' },
                    { label: 'Algorithms', value: 'algorithms' },
                    { label: 'Behavioral', value: 'behavioral' },
                    { label: 'Backend', value: 'backend' },
                  ]}
                />
              </div>
              {visibleQuestions.map((q) => (
                <div key={q.id} style={{ padding: 14, borderRadius: 8, background: 'var(--bg-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Badge tone="info">{q.category}</Badge>
                      <Badge tone={q.difficulty === 'hard' ? 'danger' : 'neutral'}>{q.difficulty}</Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, practiceCount: item.practiceCount + 1 } : item
                          )
                        )
                      }
                    >
                      Practiced ({q.practiceCount})
                    </Button>
                  </div>
                  <div style={{ fontWeight: 600 }}>{q.questionText}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {q.keyPoints.map((kp) => (
                      <Badge key={kp} tone="neutral">
                        {kp}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'star' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <form onSubmit={addStarStory} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Input label="Story Title" required value={storyTitle} onChange={(e) => setStoryTitle(e.target.value)} />
                <Input label="Competency" value={competency} onChange={(e) => setCompetency(e.target.value)} />
                <Textarea label="Situation" rows={2} value={situation} onChange={(e) => setSituation(e.target.value)} />
                <Textarea label="Task" rows={2} value={task} onChange={(e) => setTask(e.target.value)} />
                <Textarea label="Action" rows={3} value={action} onChange={(e) => setAction(e.target.value)} />
                <Textarea label="Result (include metrics)" rows={2} value={result} onChange={(e) => setResult(e.target.value)} />
                <Button type="submit">Save STAR Story</Button>
              </form>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {stories.map((s) => (
                  <div key={s.id} style={{ padding: 14, borderRadius: 8, background: 'var(--bg-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{s.title}</strong>
                      <Badge tone="success">Score {s.strengthScore}%</Badge>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>{s.competency}</div>
                    <div style={{ fontSize: 13 }}>{s.result}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'rubric' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 520 }}>
              <Input label="Mock Topic" value={rubricTopic} onChange={(e) => setRubricTopic(e.target.value)} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Input label="Problem Solving (1-5)" type="number" min={1} max={5} value={psScore} onChange={(e) => setPsScore(Number(e.target.value))} />
                <Input label="Communication (1-5)" type="number" min={1} max={5} value={commScore} onChange={(e) => setCommScore(Number(e.target.value))} />
                <Input label="Technical Depth (1-5)" type="number" min={1} max={5} value={techScore} onChange={(e) => setTechScore(Number(e.target.value))} />
                <Input label="Code / Design Quality (1-5)" type="number" min={1} max={5} value={qualityScore} onChange={(e) => setQualityScore(Number(e.target.value))} />
              </div>
              <Badge tone="info">Computed Overall Rubric Score: {rubricAvg} / 5.0</Badge>
            </div>
          )}
        </CardBody>
      </Card>

      <Modal open={scheduleOpen} title="Schedule Interview Round" onClose={() => setScheduleOpen(false)}>
        <form onSubmit={addInterview} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input label="Company" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Input label="Role Title" required value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
          <Input label="Round Name" required value={roundName} onChange={(e) => setRoundName(e.target.value)} />
          <Input label="Start Time" type="datetime-local" value={scheduledStart} onChange={(e) => setScheduledStart(e.target.value)} />
          <Button type="submit">Schedule Interview</Button>
        </form>
      </Modal>
    </div>
  );
}
