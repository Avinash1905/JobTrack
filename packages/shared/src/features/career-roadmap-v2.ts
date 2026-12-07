import { z } from 'zod';

export const ROADMAP_NODE_CATEGORIES = [
  'foundations',
  'system_design',
  'coding_practice',
  'capstone_project',
  'domain_deep_dive',
  'leadership',
  'interview_prep',
] as const;

export type RoadmapNodeCategory = (typeof ROADMAP_NODE_CATEGORIES)[number];

export const ROADMAP_NODE_STATUSES = [
  'pending',
  'in_progress',
  'blocked',
  'completed',
  'skipped',
] as const;

export type RoadmapNodeStatus = (typeof ROADMAP_NODE_STATUSES)[number];

export const ARTIFACT_TYPES = [
  'github_repo',
  'architecture_doc',
  'blog_post',
  'benchmark_report',
  'certification',
  'live_demo',
] as const;

export type ArtifactType = (typeof ARTIFACT_TYPES)[number];

export interface RoleTransitionTemplateNode {
  nodeCode: string;
  title: string;
  category: RoadmapNodeCategory;
  weekNumber: number;
  estimatedHours: number;
  prerequisites: readonly string[];
  skillTags: readonly string[];
  deliverables: readonly string[];
  priorityScore: number;
}

export interface RoleTransitionBlueprint {
  key: string;
  fromRole: string;
  toRole: string;
  targetLevel: string;
  recommendedWeeks: number;
  expectedCompUpliftPct: number;
  bridgeSkills: readonly string[];
  nodes: readonly RoleTransitionTemplateNode[];
}

export const CAREER_ROLE_TRANSITION_CATALOG: readonly RoleTransitionBlueprint[] = [
  {
    key: 'backend-to-staff-systems',
    fromRole: 'Senior Backend Engineer',
    toRole: 'Staff Distributed Systems Engineer',
    targetLevel: 'L6',
    recommendedWeeks: 12,
    expectedCompUpliftPct: 24,
    bridgeSkills: ['Raft / Consensus', 'Multi-Region Failover', 'Storage Engines', 'RFC Leadership'],
    nodes: [
      {
        nodeCode: 'SYS-01',
        title: 'Consensus, Leases & Split-Brain Mitigation',
        category: 'foundations',
        weekNumber: 1,
        estimatedHours: 10,
        prerequisites: [],
        skillTags: ['Distributed Systems', 'Raft', 'Clock Skew'],
        deliverables: ['Annotated Raft invariant summary', 'Fencing token design note'],
        priorityScore: 95,
      },
      {
        nodeCode: 'SYS-02',
        title: 'LSM-Tree & Write-Ahead Log Storage Internals',
        category: 'domain_deep_dive',
        weekNumber: 3,
        estimatedHours: 14,
        prerequisites: ['SYS-01'],
        skillTags: ['Storage Engines', 'Compaction', 'Go'],
        deliverables: ['Mini WAL + memtable prototype', 'Read/write amplification benchmark'],
        priorityScore: 90,
      },
      {
        nodeCode: 'SYS-03',
        title: 'Multi-Region Active-Active Replication Design',
        category: 'system_design',
        weekNumber: 5,
        estimatedHours: 12,
        prerequisites: ['SYS-01'],
        skillTags: ['System Design', 'CRDTs', 'PostgreSQL'],
        deliverables: ['Full architecture RFC with RTO/RPO SLA math'],
        priorityScore: 92,
      },
      {
        nodeCode: 'SYS-04',
        title: 'Distributed Task Scheduler Capstone & Load Test',
        category: 'capstone_project',
        weekNumber: 8,
        estimatedHours: 20,
        prerequisites: ['SYS-02', 'SYS-03'],
        skillTags: ['Kafka', 'Kubernetes', 'Observability'],
        deliverables: ['GitHub repo with chaos test harness', 'p99 latency benchmark report'],
        priorityScore: 96,
      },
      {
        nodeCode: 'SYS-05',
        title: 'Org-Wide RFC Review & Staff Scope Storytelling',
        category: 'leadership',
        weekNumber: 10,
        estimatedHours: 8,
        prerequisites: ['SYS-03'],
        skillTags: ['Technical Strategy', 'Cross-Team Alignment'],
        deliverables: ['3 Staff-level STAR impact stories'],
        priorityScore: 88,
      },
      {
        nodeCode: 'SYS-06',
        title: 'Timed Staff Architecture & Failure-Mode Mock Loops',
        category: 'interview_prep',
        weekNumber: 12,
        estimatedHours: 10,
        prerequisites: ['SYS-04', 'SYS-05'],
        skillTags: ['System Design', 'Bar Raiser Prep'],
        deliverables: ['4 recorded 50-min mock architecture debriefs'],
        priorityScore: 94,
      },
    ],
  },
  {
    key: 'fullstack-to-ai-product',
    fromRole: 'Full-Stack Engineer',
    toRole: 'Senior AI Product Engineer',
    targetLevel: 'L5',
    recommendedWeeks: 10,
    expectedCompUpliftPct: 21,
    bridgeSkills: ['Hybrid Retrieval', 'Eval Harnesses', 'Streaming UX', 'Python / FastAPI'],
    nodes: [
      {
        nodeCode: 'AIP-01',
        title: 'Embeddings, Chunking & Hybrid BM25+Vector Retrieval',
        category: 'foundations',
        weekNumber: 1,
        estimatedHours: 10,
        prerequisites: [],
        skillTags: ['BM25', 'Vector Search', 'Python'],
        deliverables: ['Hybrid retrieval evaluation notebook'],
        priorityScore: 94,
      },
      {
        nodeCode: 'AIP-02',
        title: 'Deterministic Evaluation Harnesses & Regression Suites',
        category: 'domain_deep_dive',
        weekNumber: 3,
        estimatedHours: 12,
        prerequisites: ['AIP-01'],
        skillTags: ['LLM Evals', 'Precision@K', 'TypeScript'],
        deliverables: ['Automated golden-dataset eval runner'],
        priorityScore: 92,
      },
      {
        nodeCode: 'AIP-03',
        title: 'Low-Latency Streaming Tool-Use UI Architecture',
        category: 'system_design',
        weekNumber: 5,
        estimatedHours: 10,
        prerequisites: ['AIP-01'],
        skillTags: ['React', 'SSE Streaming', 'State Machines'],
        deliverables: ['Interactive streaming workbench design doc'],
        priorityScore: 86,
      },
      {
        nodeCode: 'AIP-04',
        title: 'End-to-End Citation-Grounded Copilot Capstone',
        category: 'capstone_project',
        weekNumber: 8,
        estimatedHours: 18,
        prerequisites: ['AIP-02', 'AIP-03'],
        skillTags: ['FastAPI', 'React', 'PostgreSQL'],
        deliverables: ['Live demo + latency/cost telemetry dashboard'],
        priorityScore: 95,
      },
      {
        nodeCode: 'AIP-05',
        title: 'AI Systems Design & Product Sense Mock Drills',
        category: 'interview_prep',
        weekNumber: 10,
        estimatedHours: 8,
        prerequisites: ['AIP-04'],
        skillTags: ['AI System Design', 'Product Tradeoffs'],
        deliverables: ['Completed 3 mock product-AI architecture sessions'],
        priorityScore: 90,
      },
    ],
  },
  {
    key: 'frontend-to-design-systems',
    fromRole: 'Frontend Engineer',
    toRole: 'Staff Design Systems & UI Platform Engineer',
    targetLevel: 'L6',
    recommendedWeeks: 10,
    expectedCompUpliftPct: 19,
    bridgeSkills: ['Design Tokens', 'WCAG AAA Accessibility', 'Compiler/AST Tooling', 'Core Web Vitals'],
    nodes: [
      {
        nodeCode: 'DS-01',
        title: 'Semantic Token Architecture & Multi-Theme Compilation',
        category: 'foundations',
        weekNumber: 1,
        estimatedHours: 8,
        prerequisites: [],
        skillTags: ['Design Tokens', 'CSS Architecture', 'TypeScript'],
        deliverables: ['Token pipeline outputting CSS vars & TS types'],
        priorityScore: 91,
      },
      {
        nodeCode: 'DS-02',
        title: 'Accessible Headless Primitives & Keyboard Navigation',
        category: 'domain_deep_dive',
        weekNumber: 3,
        estimatedHours: 12,
        prerequisites: ['DS-01'],
        skillTags: ['ARIA', 'React', 'Focus Management'],
        deliverables: ['Zero-dependency Combobox + Dialog primitives with automated a11y tests'],
        priorityScore: 94,
      },
      {
        nodeCode: 'DS-03',
        title: 'Bundle Budgets, Render Profiling & Virtualization',
        category: 'system_design',
        weekNumber: 6,
        estimatedHours: 10,
        prerequisites: ['DS-02'],
        skillTags: ['Performance', 'React Profiler', 'Vite'],
        deliverables: ['Before/after flamegraph optimization case study'],
        priorityScore: 89,
      },
      {
        nodeCode: 'DS-04',
        title: 'Component Governance & Visual Regression Pipeline',
        category: 'capstone_project',
        weekNumber: 8,
        estimatedHours: 14,
        prerequisites: ['DS-02', 'DS-03'],
        skillTags: ['Playwright', 'Storybook', 'CI/CD'],
        deliverables: ['Open-source UI kit with snapshot diff gate'],
        priorityScore: 93,
      },
      {
        nodeCode: 'DS-05',
        title: 'Frontend Architecture & Leadership Case Studies',
        category: 'interview_prep',
        weekNumber: 10,
        estimatedHours: 8,
        prerequisites: ['DS-04'],
        skillTags: ['Frontend System Design', 'Adoption Strategy'],
        deliverables: ['2 deep-dive migration decks'],
        priorityScore: 88,
      },
    ],
  },
];

export const RoadmapTrackSchema = z.object({
  id: z.string(),
  title: z.string(),
  currentRole: z.string(),
  targetRole: z.string(),
  targetLevel: z.string(),
  weeklyHoursBudget: z.number(),
  targetWeeks: z.number(),
  status: z.enum(['draft', 'active', 'paused', 'completed', 'archived']),
  readinessScore: z.number(),
  paceStatus: z.enum(['ahead', 'on_track', 'at_risk', 'behind']),
});

export type RoadmapTrackDto = z.infer<typeof RoadmapTrackSchema>;

export interface TopoNodeInput {
  nodeCode: string;
  estimatedHours: number;
  prerequisites: readonly string[];
  status: RoadmapNodeStatus;
}

export function topologicalOrderAndCriticalPath(nodes: readonly TopoNodeInput[]): {
  orderedCodes: string[];
  hasCycle: boolean;
  criticalPathCodes: string[];
  criticalPathHours: number;
} {
  const byCode = new Map<string, TopoNodeInput>();
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const n of nodes) {
    byCode.set(n.nodeCode, n);
    inDegree.set(n.nodeCode, 0);
    dependents.set(n.nodeCode, []);
  }

  for (const n of nodes) {
    for (const pre of n.prerequisites) {
      if (!byCode.has(pre)) continue;
      inDegree.set(n.nodeCode, (inDegree.get(n.nodeCode) ?? 0) + 1);
      const list = dependents.get(pre) ?? [];
      list.push(n.nodeCode);
      dependents.set(pre, list);
    }
  }

  const queue: string[] = [];
  for (const [code, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(code);
  }

  const orderedCodes: string[] = [];
  const longestHours = new Map<string, number>();
  const predecessorOnLongest = new Map<string, string | null>();

  for (const code of queue) {
    const node = byCode.get(code)!;
    longestHours.set(code, node.estimatedHours);
    predecessorOnLongest.set(code, null);
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    orderedCodes.push(current);
    const curCost = longestHours.get(current) ?? byCode.get(current)!.estimatedHours;

    for (const dep of dependents.get(current) ?? []) {
      const depNode = byCode.get(dep)!;
      const candidateCost = curCost + depNode.estimatedHours;
      if (candidateCost > (longestHours.get(dep) ?? 0)) {
        longestHours.set(dep, candidateCost);
        predecessorOnLongest.set(dep, current);
      }
      const nextDeg = (inDegree.get(dep) ?? 1) - 1;
      inDegree.set(dep, nextDeg);
      if (nextDeg === 0) queue.push(dep);
    }
  }

  const hasCycle = orderedCodes.length < nodes.length;
  let maxEndCode: string | null = null;
  let maxHours = 0;
  for (const [code, hrs] of longestHours.entries()) {
    if (hrs > maxHours) {
      maxHours = hrs;
      maxEndCode = code;
    }
  }

  const criticalPathCodes: string[] = [];
  let cursor = maxEndCode;
  while (cursor) {
    criticalPathCodes.unshift(cursor);
    cursor = predecessorOnLongest.get(cursor) ?? null;
  }

  return {
    orderedCodes,
    hasCycle,
    criticalPathCodes,
    criticalPathHours: Number(maxHours.toFixed(1)),
  };
}

export function simulateTimelineForHours(
  remainingHours: number,
  weeklyHours: number,
  targetWeeksRemaining: number
): {
  projectedWeeks: number;
  paceStatus: 'ahead' | 'on_track' | 'at_risk' | 'behind';
  bufferWeeks: number;
} {
  const safeWeekly = Math.max(1, weeklyHours);
  const projectedWeeks = Number((remainingHours / safeWeekly).toFixed(1));
  const bufferWeeks = Number((targetWeeksRemaining - projectedWeeks).toFixed(1));
  let paceStatus: 'ahead' | 'on_track' | 'at_risk' | 'behind' = 'on_track';
  if (bufferWeeks >= 2) paceStatus = 'ahead';
  else if (bufferWeeks >= 0) paceStatus = 'on_track';
  else if (bufferWeeks >= -2) paceStatus = 'at_risk';
  else paceStatus = 'behind';

  return { projectedWeeks, paceStatus, bufferWeeks };
}
