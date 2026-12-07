import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface PanelistVote {
  reviewer: string;
  round: string;
  technical: number;
  communication: number;
  ownership: number;
  recommendation: 'strong_hire' | 'hire' | 'lean_hire' | 'lean_no' | 'no_hire';
  notes: string;
}

const INITIAL_VOTES: PanelistVote[] = [
  {
    reviewer: 'Elena Vance (Staff Eng)',
    round: 'System Design',
    technical: 5,
    communication: 4,
    ownership: 5,
    recommendation: 'strong_hire',
    notes: 'Excellent trade-off reasoning for multi-region failover.',
  },
  {
    reviewer: 'Marcus Chen (Senior Eng)',
    round: 'Algorithms & Coding',
    technical: 3,
    communication: 3,
    ownership: 4,
    recommendation: 'lean_no',
    notes: 'Needed hints on sliding window boundary conditions.',
  },
];

export const RecruiterScorecardMatrixPage: React.FC = () => {
  const [votes, setVotes] = useState<PanelistVote[]>(INITIAL_VOTES);
  const [round, setRound] = useState('Hiring Manager');
  const [recommendation, setRecommendation] = useState<PanelistVote['recommendation']>('hire');
  const [technical, setTechnical] = useState(4);
  const [notes, setNotes] = useState('');

  const addVote = () => {
    if (!notes.trim()) return;
    setVotes((prev) => [
      ...prev,
      {
        reviewer: 'You (Committee Lead)',
        round,
        technical,
        communication: 4,
        ownership: 4,
        recommendation,
        notes: notes.trim(),
      },
    ]);
    setNotes('');
  };

  const avgTech = (votes.reduce((s, v) => s + v.technical, 0) / Math.max(1, votes.length)).toFixed(2);
  const hasSplit = votes.some((v) => v.recommendation === 'strong_hire') && votes.some((v) => v.recommendation.includes('no'));

  return (
    <Card>
      <CardHeader
        title="Hiring Committee Scorecard Consensus Matrix"
        subtitle="Review multi-interviewer scores, calibration variance alerts, and hiring sign-off"
        actions={<strong style={{ fontSize: 15 }}>Avg Technical: {avgTech} / 5</strong>}
      />
      <CardBody>
        {hasSplit && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px',
              marginBottom: 14,
              borderRadius: 8,
              background: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#92400e',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <AlertCircle size={16} /> High variance detected across panelists (Strong Hire vs Lean No). Debrief recommended.
          </div>
        )}

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginBottom: 18 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--jt-border, #e2e8f0)' }}>
              <th style={{ padding: 8 }}>Interviewer</th>
              <th style={{ padding: 8 }}>Round</th>
              <th style={{ padding: 8 }}>Tech</th>
              <th style={{ padding: 8 }}>Recommendation</th>
              <th style={{ padding: 8 }}>Summary Notes</th>
            </tr>
          </thead>
          <tbody>
            {votes.map((v, i) => (
              <tr key={i} style={{ borderBottom: '1px solid var(--jt-border, #e2e8f0)' }}>
                <td style={{ padding: 8, fontWeight: 600 }}>{v.reviewer}</td>
                <td style={{ padding: 8 }}>{v.round}</td>
                <td style={{ padding: 8 }}>{v.technical}/5</td>
                <td style={{ padding: 8, textTransform: 'uppercase', fontWeight: 700, fontSize: 11 }}>{v.recommendation}</td>
                <td style={{ padding: 8 }}>{v.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input value={round} onChange={(e) => setRound(e.target.value)} placeholder="Round" style={{ padding: 7 }} />
          <select value={recommendation} onChange={(e) => setRecommendation(e.target.value as PanelistVote['recommendation'])} style={{ padding: 7 }}>
            <option value="strong_hire">Strong Hire</option>
            <option value="hire">Hire</option>
            <option value="lean_hire">Lean Hire</option>
            <option value="lean_no">Lean No</option>
            <option value="no_hire">No Hire</option>
          </select>
          <input type="number" min={1} max={5} value={technical} onChange={(e) => setTechnical(Number(e.target.value))} style={{ width: 65, padding: 7 }} />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Enter calibrated scorecard feedback..." style={{ flex: 1, minWidth: 200, padding: 7 }} />
          <button type="button" onClick={addVote} style={{ padding: '7px 14px', fontWeight: 600, cursor: 'pointer' }}>
            Submit Vote
          </button>
        </div>
      </CardBody>
    </Card>
  );
};
