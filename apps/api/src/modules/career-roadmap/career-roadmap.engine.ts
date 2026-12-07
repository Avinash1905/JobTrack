import type {
  RoadmapArtifactRow,
  RoadmapCheckinRow,
  RoadmapNodeRow,
  RoadmapTrackRow,
} from './career-roadmap.types.js';

function parseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

export interface CriticalPathAnalysis {
  orderedNodeCodes: string[];
  hasCycle: boolean;
  criticalPathCodes: string[];
  criticalPathHours: number;
  blockedNodeCodes: string[];
  readyToStartNodeCodes: string[];
}

export interface TrackHealthSnapshot {
  completionPct: number;
  readinessScore: number;
  totalEstimatedHours: number;
  totalLoggedHours: number;
  remainingHours: number;
  projectedWeeksToFinish: number;
  paceStatus: 'ahead' | 'on_track' | 'at_risk' | 'behind';
  artifactBonusPoints: number;
  avgWeeklyMomentum: number;
}

export interface WhatIfScenarioPoint {
  weeklyHours: number;
  projectedWeeks: number;
  projectedCompletionIso: string;
  paceStatus: 'ahead' | 'on_track' | 'at_risk' | 'behind';
}

export interface TemplateMilestoneSeed {
  nodeCode: string;
  title: string;
  category: RoadmapNodeRow['category'];
  weekNumber: number;
  estimatedHours: number;
  prerequisites: string[];
  skillTags: string[];
  deliverables: string[];
  priorityScore: number;
}

const ROLE_TEMPLATE_MAP: Record<string, readonly TemplateMilestoneSeed[]> = {
  'backend-to-staff-systems': [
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
  'fullstack-to-ai-product': [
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
};

export function getTemplateNodesForKey(templateKey?: string): readonly TemplateMilestoneSeed[] {
  if (!templateKey) return ROLE_TEMPLATE_MAP['backend-to-staff-systems'] ?? [];
  return ROLE_TEMPLATE_MAP[templateKey] ?? ROLE_TEMPLATE_MAP['backend-to-staff-systems'] ?? [];
}

export function analyzeCriticalPath(nodes: readonly RoadmapNodeRow[]): CriticalPathAnalysis {
  const byCode = new Map<string, RoadmapNodeRow>();
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  const completedCodes = new Set<string>();

  for (const n of nodes) {
    byCode.set(n.node_code, n);
    inDegree.set(n.node_code, 0);
    dependents.set(n.node_code, []);
    if (n.status === 'completed' || n.status === 'skipped') {
      completedCodes.add(n.node_code);
    }
  }

  for (const n of nodes) {
    const prereqs = parseArray(n.prerequisite_codes_json);
    for (const pre of prereqs) {
      if (!byCode.has(pre)) continue;
      inDegree.set(n.node_code, (inDegree.get(n.node_code) ?? 0) + 1);
      const list = dependents.get(pre) ?? [];
      list.push(n.node_code);
      dependents.set(pre, list);
    }
  }

  const queue: string[] = [];
  const longestHours = new Map<string, number>();
  const prevNode = new Map<string, string | null>();

  for (const [code, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(code);
      longestHours.set(code, byCode.get(code)!.estimated_hours);
      prevNode.set(code, null);
    }
  }

  const orderedNodeCodes: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    orderedNodeCodes.push(current);
    const baseCost = longestHours.get(current) ?? byCode.get(current)!.estimated_hours;

    for (const dep of dependents.get(current) ?? []) {
      const depRow = byCode.get(dep)!;
      const candidate = baseCost + depRow.estimated_hours;
      if (candidate > (longestHours.get(dep) ?? 0)) {
        longestHours.set(dep, candidate);
        prevNode.set(dep, current);
      }
      const nextDeg = (inDegree.get(dep) ?? 1) - 1;
      inDegree.set(dep, nextDeg);
      if (nextDeg === 0) queue.push(dep);
    }
  }

  let bestEnd: string | null = null;
  let maxHours = 0;
  for (const [code, hrs] of longestHours.entries()) {
    if (hrs > maxHours) {
      maxHours = hrs;
      bestEnd = code;
    }
  }

  const criticalPathCodes: string[] = [];
  let cursor = bestEnd;
  while (cursor) {
    criticalPathCodes.unshift(cursor);
    cursor = prevNode.get(cursor) ?? null;
  }

  const blockedNodeCodes: string[] = [];
  const readyToStartNodeCodes: string[] = [];
  for (const n of nodes) {
    if (n.status === 'completed' || n.status === 'skipped') continue;
    const prereqs = parseArray(n.prerequisite_codes_json);
    const unmet = prereqs.filter((p) => byCode.has(p) && !completedCodes.has(p));
    if (unmet.length > 0 || n.status === 'blocked') {
      blockedNodeCodes.push(n.node_code);
    } else if (n.status === 'pending' || n.status === 'in_progress') {
      readyToStartNodeCodes.push(n.node_code);
    }
  }

  return {
    orderedNodeCodes,
    hasCycle: orderedNodeCodes.length < nodes.length,
    criticalPathCodes,
    criticalPathHours: Number(maxHours.toFixed(1)),
    blockedNodeCodes,
    readyToStartNodeCodes,
  };
}

export function computeTrackHealth(
  track: RoadmapTrackRow,
  nodes: readonly RoadmapNodeRow[],
  checkins: readonly RoadmapCheckinRow[],
  artifacts: readonly RoadmapArtifactRow[],
  nowIsoStr: string
): TrackHealthSnapshot {
  const totalNodes = nodes.length;
  const completedNodes = nodes.filter((n) => n.status === 'completed').length;
  const completionPct =
    totalNodes > 0 ? Number(((completedNodes / totalNodes) * 100).toFixed(1)) : 0;

  const totalEstimatedHours = Number(
    nodes.reduce((sum, n) => sum + n.estimated_hours, 0).toFixed(1)
  );
  const totalLoggedHours = Number(
    nodes.reduce((sum, n) => sum + n.logged_hours, 0).toFixed(1)
  );
  const remainingHours = Number(
    nodes
      .filter((n) => n.status !== 'completed' && n.status !== 'skipped')
      .reduce((sum, n) => sum + Math.max(0, n.estimated_hours - n.logged_hours), 0)
      .toFixed(1)
  );

  const avgWeeklyMomentum =
    checkins.length > 0
      ? Number(
          (checkins.reduce((sum, c) => sum + c.momentum_score, 0) / checkins.length).toFixed(1)
        )
      : 70;

  const effectiveWeeklyRate =
    checkins.length >= 2
      ? Math.max(
          2,
          checkins.reduce((sum, c) => sum + c.actual_hours, 0) / checkins.length
        )
      : track.weekly_hours_budget;

  const projectedWeeksToFinish = Number(
    (remainingHours / Math.max(1, effectiveWeeklyRate)).toFixed(1)
  );

  const msRemaining =
    new Date(track.target_completion_at).getTime() - new Date(nowIsoStr).getTime();
  const targetWeeksLeft = Math.max(0.5, msRemaining / (7 * 86_400_000));
  const buffer = targetWeeksLeft - projectedWeeksToFinish;

  let paceStatus: TrackHealthSnapshot['paceStatus'] = 'on_track';
  if (buffer >= 2) paceStatus = 'ahead';
  else if (buffer >= 0) paceStatus = 'on_track';
  else if (buffer >= -2) paceStatus = 'at_risk';
  else paceStatus = 'behind';

  const verifiedArtifacts = artifacts.filter(
    (a) => a.verification_status === 'mentor_reviewed' || a.verification_status === 'published'
  ).length;
  const draftOrSelfArtifacts = artifacts.length - verifiedArtifacts;
  const artifactBonusPoints = Math.min(18, verifiedArtifacts * 5 + draftOrSelfArtifacts * 2);

  const readinessScore = Number(
    Math.min(
      100,
      completionPct * 0.65 +
        (avgWeeklyMomentum / 100) * 17 +
        artifactBonusPoints
    ).toFixed(1)
  );

  return {
    completionPct,
    readinessScore,
    totalEstimatedHours,
    totalLoggedHours,
    remainingHours,
    projectedWeeksToFinish,
    paceStatus,
    artifactBonusPoints,
    avgWeeklyMomentum,
  };
}

export function simulateWhatIfHoursCurve(
  remainingHours: number,
  targetCompletionAtIso: string,
  nowIsoStr: string,
  focusHours: number
): {
  selectedScenario: WhatIfScenarioPoint;
  curve: WhatIfScenarioPoint[];
} {
  const nowMs = new Date(nowIsoStr).getTime();
  const targetWeeksLeft = Math.max(
    1,
    (new Date(targetCompletionAtIso).getTime() - nowMs) / (7 * 86_400_000)
  );

  const buildPoint = (hrs: number): WhatIfScenarioPoint => {
    const weeks = Number((remainingHours / Math.max(1, hrs)).toFixed(1));
    const projectedCompletionIso = new Date(nowMs + weeks * 7 * 86_400_000).toISOString();
    const diff = targetWeeksLeft - weeks;
    let paceStatus: WhatIfScenarioPoint['paceStatus'] = 'on_track';
    if (diff >= 2) paceStatus = 'ahead';
    else if (diff >= 0) paceStatus = 'on_track';
    else if (diff >= -2) paceStatus = 'at_risk';
    else paceStatus = 'behind';
    return {
      weeklyHours: hrs,
      projectedWeeks: weeks,
      projectedCompletionIso,
      paceStatus,
    };
  };

  const buckets = [6, 10, 14, 18, 24, 30];
  return {
    selectedScenario: buildPoint(focusHours),
    curve: buckets.map((b) => buildPoint(b)),
  };
}
