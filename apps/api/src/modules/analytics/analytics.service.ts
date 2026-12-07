import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import type { RbacService } from '../rbac/rbac.service.js';

export interface FunnelStageStat {
  stage: string;
  count: number;
  percentageOfApplied: number;
}

export interface SourceEffectivenessStat {
  source: string;
  totalApplications: number;
  interviewsReached: number;
  offersReceived: number;
  responseRatePercent: number;
}

export interface WeeklyVelocityPoint {
  week: string;
  applicationsCreated: number;
  interviewsScheduled: number;
}

export interface CareerProgressReport {
  generatedAt: string;
  totalApplications: number;
  activeApplications: number;
  interviewsScheduled: number;
  interviewsCompleted: number;
  averageMockScore: number;
  skillsTracked: number;
  studyHoursLogged: number;
  offerConversionRatePercent: number;
  averageExpectedSalary: number;
  averageOfferedSalary: number;
  funnel: FunnelStageStat[];
  sourceEffectiveness: SourceEffectivenessStat[];
}

export class AnalyticsService {
  private readonly db: DatabaseConnection;
  private readonly rbac: RbacService;

  constructor(deps: { db: DatabaseConnection; rbac: RbacService }) {
    this.db = deps.db;
    this.rbac = deps.rbac;
  }

  getFunnelMetrics(principal: AuthPrincipal): FunnelStageStat[] {
    this.rbac.assertPermission(principal, 'analytics:read');
    const rows = this.db.all<{ status: string; cnt: number }>(
      'SELECT status, COUNT(*) AS cnt FROM applications WHERE user_id = ? GROUP BY status;',
      [principal.userId]
    );
    const counts = new Map(rows.map((r) => [r.status, Number(r.cnt)]));
    const totalSubmitted =
      (counts.get('applied') ?? 0) +
      (counts.get('screening') ?? 0) +
      (counts.get('assessment') ?? 0) +
      (counts.get('interviewing') ?? 0) +
      (counts.get('final_round') ?? 0) +
      (counts.get('offer_received') ?? 0) +
      (counts.get('offer_accepted') ?? 0) +
      (counts.get('rejected') ?? 0);

    const denom = Math.max(1, totalSubmitted);
    const orderedStages = [
      'saved',
      'preparing',
      'applied',
      'screening',
      'assessment',
      'interviewing',
      'final_round',
      'offer_received',
      'offer_accepted',
      'rejected',
    ];

    return orderedStages.map((stage) => {
      const count = counts.get(stage) ?? 0;
      return {
        stage,
        count,
        percentageOfApplied: Number(((count / denom) * 100).toFixed(1)),
      };
    });
  }

  getSourceEffectiveness(principal: AuthPrincipal): SourceEffectivenessStat[] {
    this.rbac.assertPermission(principal, 'analytics:read');
    const rows = this.db.all<{ source: string; status: string }>(
      'SELECT source, status FROM applications WHERE user_id = ?;',
      [principal.userId]
    );

    const bySource = new Map<
      string,
      { total: number; interviews: number; offers: number }
    >();

    const interviewStages = new Set([
      'screening',
      'assessment',
      'interviewing',
      'final_round',
      'offer_received',
      'offer_accepted',
      'offer_declined',
    ]);
    const offerStages = new Set(['offer_received', 'offer_accepted', 'offer_declined']);

    for (const row of rows) {
      const entry = bySource.get(row.source) ?? { total: 0, interviews: 0, offers: 0 };
      entry.total += 1;
      if (interviewStages.has(row.status)) entry.interviews += 1;
      if (offerStages.has(row.status)) entry.offers += 1;
      bySource.set(row.source, entry);
    }

    return [...bySource.entries()]
      .map(([source, s]) => ({
        source,
        totalApplications: s.total,
        interviewsReached: s.interviews,
        offersReceived: s.offers,
        responseRatePercent: s.total === 0 ? 0 : Number(((s.interviews / s.total) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.responseRatePercent - a.responseRatePercent);
  }

  getWeeklyVelocity(principal: AuthPrincipal): WeeklyVelocityPoint[] {
    this.rbac.assertPermission(principal, 'analytics:read');
    const appRows = this.db.all<{ week: string; cnt: number }>(
      `SELECT strftime('%Y-W%W', created_at) AS week, COUNT(*) AS cnt
       FROM applications WHERE user_id = ? GROUP BY week ORDER BY week ASC;`,
      [principal.userId]
    );
    const ivRows = this.db.all<{ week: string; cnt: number }>(
      `SELECT strftime('%Y-W%W', scheduled_start) AS week, COUNT(*) AS cnt
       FROM interviews WHERE user_id = ? GROUP BY week ORDER BY week ASC;`,
      [principal.userId]
    );

    const map = new Map<string, WeeklyVelocityPoint>();
    for (const r of appRows) {
      map.set(r.week, {
        week: r.week,
        applicationsCreated: Number(r.cnt),
        interviewsScheduled: 0,
      });
    }
    for (const r of ivRows) {
      const existing = map.get(r.week) ?? {
        week: r.week,
        applicationsCreated: 0,
        interviewsScheduled: 0,
      };
      existing.interviewsScheduled = Number(r.cnt);
      map.set(r.week, existing);
    }

    return [...map.values()].sort((a, b) => a.week.localeCompare(b.week));
  }

  buildCareerProgressReport(principal: AuthPrincipal): CareerProgressReport {
    this.rbac.assertPermission(principal, 'analytics:read');

    const appTotals = this.db.get<{
      total: number;
      active: number;
      avg_expected: number | null;
      avg_offered: number | null;
    }>(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN archived_at IS NULL AND status NOT IN ('rejected', 'withdrawn', 'offer_declined') THEN 1 ELSE 0 END) AS active,
         AVG(expected_salary) AS avg_expected,
         AVG(offered_salary) AS avg_offered
       FROM applications WHERE user_id = ?;`,
      [principal.userId]
    );

    const ivTotals = this.db.get<{ total: number; completed: number }>(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
       FROM interviews WHERE user_id = ?;`,
      [principal.userId]
    );

    const mockAvg = this.db.get<{ avg_score: number | null }>(
      'SELECT AVG(overall_score) AS avg_score FROM mock_rubric_evaluations WHERE user_id = ?;',
      [principal.userId]
    );

    const skillsCnt = this.db.get<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM user_skills WHERE user_id = ?;',
      [principal.userId]
    );

    const studySum = this.db.get<{ mins: number | null }>(
      'SELECT SUM(duration_minutes) AS mins FROM study_sessions WHERE user_id = ?;',
      [principal.userId]
    );

    const offersCnt = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM applications WHERE user_id = ? AND status IN ('offer_received', 'offer_accepted', 'offer_declined');`,
      [principal.userId]
    );

    const totalApps = Number(appTotals?.total ?? 0);
    const totalOffers = Number(offersCnt?.cnt ?? 0);

    return {
      generatedAt: new Date().toISOString(),
      totalApplications: totalApps,
      activeApplications: Number(appTotals?.active ?? 0),
      interviewsScheduled: Number(ivTotals?.total ?? 0),
      interviewsCompleted: Number(ivTotals?.completed ?? 0),
      averageMockScore: Number((mockAvg?.avg_score ?? 0).toFixed(2)),
      skillsTracked: Number(skillsCnt?.cnt ?? 0),
      studyHoursLogged: Number(((studySum?.mins ?? 0) / 60).toFixed(1)),
      offerConversionRatePercent:
        totalApps === 0 ? 0 : Number(((totalOffers / totalApps) * 100).toFixed(1)),
      averageExpectedSalary: Math.round(appTotals?.avg_expected ?? 0),
      averageOfferedSalary: Math.round(appTotals?.avg_offered ?? 0),
      funnel: this.getFunnelMetrics(principal),
      sourceEffectiveness: this.getSourceEffectiveness(principal),
    };
  }
}
