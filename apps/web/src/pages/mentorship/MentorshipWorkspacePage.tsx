import React, { useState } from 'react';
import { CheckCircle2, MessageSquare, Send } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface FeedbackThreadItem {
  id: string;
  section: string;
  author: string;
  severity: 'praise' | 'suggestion' | 'action_required';
  comment: string;
  status: 'open' | 'resolved';
  reply?: string;
}

const INITIAL_THREADS: FeedbackThreadItem[] = [
  {
    id: 'fb-1',
    section: 'Experience — Acme Cloud Bullet #1',
    author: 'Maya Mentor',
    severity: 'action_required',
    comment: 'Quantify database throughput or tail latency improvement to stand out in backend reviews.',
    status: 'open',
  },
  {
    id: 'fb-2',
    section: 'Projects — JobTrack Platform',
    author: 'Maya Mentor',
    severity: 'praise',
    comment: 'Strong architectural separation across shared types, worker queues, and Python NLP engine.',
    status: 'resolved',
    reply: 'Highlighted both Node SQLite indexing and TF-IDF ranking.',
  },
];

export const MentorshipWorkspacePage: React.FC = () => {
  const [threads, setThreads] = useState<FeedbackThreadItem[]>(INITIAL_THREADS);
  const [sectionInput, setSectionInput] = useState('Skills & Summary');
  const [commentInput, setCommentInput] = useState('');
  const [appsCompleted, setAppsCompleted] = useState(8);
  const [mockCount, setMockCount] = useState(2);
  const [winsNote, setWinsNote] = useState('');
  const [checkinSaved, setCheckinSaved] = useState(false);

  const addComment = () => {
    if (!commentInput.trim()) return;
    setThreads((prev) => [
      {
        id: `fb-${Date.now()}`,
        section: sectionInput,
        author: 'You',
        severity: 'suggestion',
        comment: commentInput.trim(),
        status: 'open',
      },
      ...prev,
    ]);
    setCommentInput('');
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <Card>
        <CardHeader
          title="Mentor Review & Resume Feedback Threads"
          subtitle="Track inline resume critiques, action items, and resolution status"
        />
        <CardBody>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            <input
              value={sectionInput}
              onChange={(e) => setSectionInput(e.target.value)}
              placeholder="Section anchor..."
              style={{ width: 210, padding: 8 }}
            />
            <input
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Post note or question for your mentor..."
              style={{ flex: 1, minWidth: 220, padding: 8 }}
            />
            <button type="button" onClick={addComment} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px' }}>
              <Send size={14} /> Post Note
            </button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {threads.map((t) => (
              <div
                key={t.id}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--jt-border, #e2e8f0)',
                  opacity: t.status === 'resolved' ? 0.78 : 1,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                    <MessageSquare size={14} /> {t.section}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 700 }}>{t.severity}</span>
                    {t.status === 'open' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setThreads((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: 'resolved' } : x)))
                        }
                        style={{ fontSize: 11, padding: '3px 8px', cursor: 'pointer' }}
                      >
                        Mark Resolved
                      </button>
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#059669' }}>
                        <CheckCircle2 size={13} /> Resolved
                      </span>
                    )}
                  </div>
                </div>
                <p style={{ margin: '0 0 4px', fontSize: 13 }}>{t.comment}</p>
                {t.reply && <div style={{ fontSize: 12, opacity: 0.75 }}>Reply: {t.reply}</div>}
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Weekly Accountability Check-In" subtitle="Share progress velocity with your placement mentor" />
        <CardBody>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 12 }}>
            <label style={{ fontSize: 12 }}>
              Applications Submitted
              <input
                type="number"
                value={appsCompleted}
                onChange={(e) => setAppsCompleted(Number(e.target.value))}
                style={{ width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>
            <label style={{ fontSize: 12 }}>
              Mock Interviews Completed
              <input
                type="number"
                value={mockCount}
                onChange={(e) => setMockCount(Number(e.target.value))}
                style={{ width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>
          </div>
          <textarea
            rows={3}
            value={winsNote}
            onChange={(e) => setWinsNote(e.target.value)}
            placeholder="Top wins and blockers this week..."
            style={{ width: '100%', padding: 8, marginBottom: 10 }}
          />
          <button
            type="button"
            onClick={() => setCheckinSaved(true)}
            style={{ padding: '8px 16px', fontWeight: 600, cursor: 'pointer' }}
          >
            Submit Weekly Check-In
          </button>
          {checkinSaved && (
            <span style={{ marginLeft: 12, fontSize: 13, color: '#059669', fontWeight: 600 }}>
              Check-in recorded for Mentor review!
            </span>
          )}
        </CardBody>
      </Card>
    </div>
  );
};
