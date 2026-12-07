import React, { useEffect, useState } from 'react';
import { Eye, Pause, Play, RotateCcw } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';

interface FlashcardPrompt {
  id: string;
  category: 'system_design' | 'algorithms' | 'behavioral' | 'backend';
  question: string;
  keyTakeaways: string[];
}

const FLASHCARDS: FlashcardPrompt[] = [
  {
    id: 'fc-1',
    category: 'system_design',
    question: 'How would you design idempotent webhook delivery with exponential backoff and circuit breaking?',
    keyTakeaways: [
      'Include unique delivery ID & HMAC timestamp header (t, v1) to prevent replay.',
      'Persist delivery state machine (pending -> delivered | dead_letter).',
      'Track consecutive failures per host and open circuit breaker temporarily.',
    ],
  },
  {
    id: 'fc-2',
    category: 'algorithms',
    question: 'When is a Sliding Window preferred over Prefix Sums, and what are the loop invariants?',
    keyTakeaways: [
      'Use Sliding Window when array elements are non-negative so expanding increases monotonically.',
      'Use Prefix Sum + HashMap when negative numbers break monotonicity.',
    ],
  },
  {
    id: 'fc-3',
    category: 'behavioral',
    question: 'Tell me about a time you disagreed with an architectural direction and resolved it.',
    keyTakeaways: [
      'Frame Problem + Trade-offs objectively using metrics (latency, operational cost).',
      'Highlight listening, building a small prototype/benchmark, and team alignment.',
    ],
  },
  {
    id: 'fc-4',
    category: 'backend',
    question: 'Why choose keyset/cursor pagination instead of OFFSET for deep feeds?',
    keyTakeaways: [
      'OFFSET O(offset + limit) scans discarded rows and shifts items under concurrent writes.',
      'Keyset pagination uses indexed tuple comparison (sort_col, id) in O(log N + limit).',
    ],
  },
];

export const FlashcardPracticePage: React.FC = () => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [running, setRunning] = useState(false);
  const [ratings, setRatings] = useState<Record<string, 'again' | 'hard' | 'good' | 'easy'>>({});

  const visibleCards =
    categoryFilter === 'all' ? FLASHCARDS : FLASHCARDS.filter((c) => c.category === categoryFilter);
  const current = visibleCards[index % Math.max(1, visibleCards.length)];

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const rateAndAdvance = (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (!current) return;
    setRatings((prev) => ({ ...prev, [current.id]: rating }));
    setRevealed(false);
    setSecondsLeft(120);
    setIndex((prev) => prev + 1);
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <Card>
        <CardHeader
          title="Timed Interview Flashcards & Spaced Repetition"
          subtitle="Practice concise 2-minute spoken responses and track confidence intervals"
          actions={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setIndex(0);
                  setRevealed(false);
                }}
                style={{ padding: '6px 10px', borderRadius: 6 }}
              >
                <option value="all">All Categories</option>
                <option value="system_design">System Design</option>
                <option value="algorithms">Algorithms</option>
                <option value="behavioral">Behavioral</option>
                <option value="backend">Backend</option>
              </select>
              <strong style={{ minWidth: 54, textAlign: 'center' }}>
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </strong>
              <button type="button" onClick={() => setRunning((r) => !r)} aria-label="Toggle timer">
                {running ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(120);
                }}
                aria-label="Reset timer"
              >
                <RotateCcw size={15} />
              </button>
            </div>
          }
        />
        <CardBody>
          {current ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ fontSize: 12, textTransform: 'uppercase', fontWeight: 700, color: '#2563eb' }}>
                {current.category.replace('_', ' ')} ({(index % visibleCards.length) + 1} / {visibleCards.length})
              </div>
              <h3 style={{ margin: 0, fontSize: 19, lineHeight: 1.45 }}>{current.question}</h3>

              {!revealed ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '9px 16px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#2563eb',
                      color: '#fff',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Eye size={15} />
                    Reveal Rubric Key Points
                  </button>
                </div>
              ) : (
                <div style={{ padding: 14, borderRadius: 8, background: 'var(--jt-surface-alt, #f8fafc)' }}>
                  <ul style={{ margin: '0 0 14px 18px' }}>
                    {current.keyTakeaways.map((point) => (
                      <li key={point} style={{ marginBottom: 6 }}>
                        {point}
                      </li>
                    ))}
                  </ul>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {(['again', 'hard', 'good', 'easy'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => rateAndAdvance(tier)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: 6,
                          border: '1px solid var(--jt-border, #cbd5e1)',
                          cursor: 'pointer',
                          fontWeight: 600,
                          textTransform: 'capitalize',
                        }}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ fontSize: 12, opacity: 0.75 }}>
                Session rated cards: {Object.keys(ratings).length} / {FLASHCARDS.length}
              </div>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
};
