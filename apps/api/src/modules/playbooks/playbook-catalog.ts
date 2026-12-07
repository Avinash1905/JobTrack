export interface SystemDesignPlaybook {
  id: string;
  title: string;
  difficulty: 'medium' | 'hard';
  estimatedMinutes: number;
  coreRequirements: string[];
  scaleTargets: string[];
  keyComponents: string[];
  tradeoffs: string[];
  followUpQuestions: string[];
}

export interface SalaryNegotiationScript {
  scenario: string;
  stage: 'initial_screen' | 'offer_received' | 'competing_offer' | 'equity_refresh';
  objective: string;
  talkingPoints: string[];
  sampleScript: string;
}

export const SYSTEM_DESIGN_PLAYBOOKS: readonly SystemDesignPlaybook[] = [
  {
    id: 'sd-rate-limiter',
    title: 'Distributed API Rate Limiter',
    difficulty: 'medium',
    estimatedMinutes: 45,
    coreRequirements: [
      'Enforce per-user and per-IP quotas under 5ms p99',
      'Support sliding-window and token-bucket rules',
      'Degrade gracefully if cache store experiences partial partition',
    ],
    scaleTargets: ['200k req/s peak', '10M active API keys', '< 2ms Redis evaluation'],
    keyComponents: ['API Gateway Envoy Filter', 'Redis Cluster with Lua Atomics', 'Async Quota Sync Worker'],
    tradeoffs: [
      'Strict consistency vs eventual replication across multi-region edge POPs',
      'Fixed window burstiness vs sliding log memory overhead',
    ],
    followUpQuestions: [
      'How do you prevent Redis hot keys for global tenant limits?',
      'How would you fail-open vs fail-closed per endpoint sensitivity?',
    ],
  },
  {
    id: 'sd-job-search',
    title: 'Real-Time Job Search & Matching Engine',
    difficulty: 'hard',
    estimatedMinutes: 50,
    coreRequirements: [
      'Faceted filtering across location, remote tier, salary band, and canonicalized skills',
      'Rank jobs against candidate resume vectors using BM25 + semantic similarity',
      'Expire closed ATS postings within 60 seconds of webhook notification',
    ],
    scaleTargets: ['5M active job documents', '50k queries/sec', '< 80ms p95 search latency'],
    keyComponents: ['Connector Ingestion Pipeline', 'OpenSearch / FTS5 Inverted Index', 'Ranking Feature Store'],
    tradeoffs: [
      'Precomputed candidate feeds vs query-time hybrid scoring',
      'Index refresh interval vs write amplification during bulk ATS syncs',
    ],
    followUpQuestions: [
      'How do you deduplicate identical jobs reposted across multiple boards?',
      'How do you calibrate salary normalization across currencies and COLA tiers?',
    ],
  },
  {
    id: 'sd-notification-fanout',
    title: 'Multi-Channel Notification & Digest Scheduler',
    difficulty: 'medium',
    estimatedMinutes: 45,
    coreRequirements: [
      'Deliver deadline alerts across in-app, email, and Slack webhooks',
      'Respect user quiet hours and per-channel notification preferences',
      'Guarantee idempotency so reminder crons never double-email candidates',
    ],
    scaleTargets: ['2M daily alerts', 'Idempotency key retention 30 days', 'Dead-letter queue monitoring'],
    keyComponents: ['Delay Queue / Partitioned Timer Wheel', 'Idempotency Ledger', 'Template Renderer Pool'],
    tradeoffs: [
      'Pull-based digest batching vs eager event streaming',
      'At-least-once delivery with dedupe table vs strict external transactionality',
    ],
    followUpQuestions: [
      'How do you isolate bulk weekly digest bursts from urgent OTP/security emails?',
      'How do circuit breakers protect workers against unresponsive webhook URLs?',
    ],
  },
  {
    id: 'sd-collaborative-editor',
    title: 'Collaborative Resume Editor & Version History',
    difficulty: 'hard',
    estimatedMinutes: 50,
    coreRequirements: [
      'Live mentor inline commenting tied to resume sections',
      'Deterministic snapshot diffs across unlimited versions',
      'Offline-tolerant auto-save without lost bullet edits',
    ],
    scaleTargets: ['100k concurrent editing sessions', 'Sub-second autosave debounce', 'Lossless audit trail'],
    keyComponents: ['WebSocket Presence Gateway', 'Append-Only Version Snapshots', 'Structural JSON Diff Engine'],
    tradeoffs: [
      'CRDT/OT per-character complexity vs section-level optimistic concurrency locks',
      'Delta storage compaction interval vs instant version rewind',
    ],
    followUpQuestions: [
      'How do you keep inline comment anchors valid when users reorder experience bullets?',
    ],
  },
];

export const NEGOTIATION_SCRIPTS: readonly SalaryNegotiationScript[] = [
  {
    scenario: 'Recruiter asks expected compensation during initial screen',
    stage: 'initial_screen',
    objective: 'Defer anchoring until role scope and leveling are calibrated.',
    talkingPoints: [
      'Express strong enthusiasm for the team and problem space first.',
      'Request the budgeted range approved for the target level.',
      'Reiterate flexibility based on total compensation mix.',
    ],
    sampleScript:
      'I am really excited about the distributed systems roadmap here. Before throwing out a single number, could you share the approved compensation band for this level so I can confirm we are aligned?',
  },
  {
    scenario: 'Countering an initial offer below market median',
    stage: 'offer_received',
    objective: 'Anchor counter-proposal with concrete skill/impact evidence and market data.',
    talkingPoints: [
      'Thank the team warmly and reaffirm intent to join if numbers align.',
      'Break down total compensation components: base, sign-on, and equity.',
      'Request an explicit adjustment or sign-on bridge.',
    ],
    sampleScript:
      'Thank you for the formal offer—I would love to join the platform group. Given my production experience cutting p99 latencies and leading migrations, plus benchmark bands for this role, an adjustment to $185k base with a $25k sign-on bonus would let me sign immediately.',
  },
  {
    scenario: 'Leveraging a competing deadline without sounding adversarial',
    stage: 'competing_offer',
    objective: 'Create constructive urgency while keeping the company as top choice.',
    talkingPoints: [
      'Be transparent about external timeline without revealing unnecessary details.',
      'Emphasize why this team remains your #1 preference.',
      'Ask for a clear decision checkpoint date.',
    ],
    sampleScript:
      'To be transparent, I have a competing offer requiring a response by Friday, though your engineering scope is my top choice. If we can bring the recurring RSU grant closer to parity, I am ready to wrap up my search and accept right away.',
  },
];
