import { generateSortableId } from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';

export interface CompanyInterviewExperience {
  id: string;
  companyName: string;
  roleTitle: string;
  outcome: 'offer' | 'rejected_final' | 'rejected_screen' | 'withdrew' | 'pending';
  difficultyRating: number;
  experienceSentiment: 'positive' | 'neutral' | 'negative';
  processDays: number | null;
  roundsSummary: string;
  topics: string[];
  createdAt: string;
}

type ExpRow = {
  id: string;
  company_name: string;
  role_title: string;
  outcome: CompanyInterviewExperience['outcome'];
  difficulty_rating: number;
  experience_sentiment: CompanyInterviewExperience['experienceSentiment'];
  process_days: number | null;
  rounds_summary: string;
  topics_json: string;
  created_at: string;
} & Record<string, SqlParam>;

export class InterviewInsightService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  submitReport(
    principal: AuthPrincipal,
    input: {
      companyName: string;
      roleTitle: string;
      outcome: CompanyInterviewExperience['outcome'];
      difficultyRating: number;
      experienceSentiment: CompanyInterviewExperience['experienceSentiment'];
      processDays?: number;
      roundsSummary: string;
      topics?: string[];
    },
  ): CompanyInterviewExperience {
    const id = generateSortableId('evt');
    const now = new Date().toISOString();
    this.db.run(
      `INSERT INTO company_interview_experiences (id, author_user_id, company_name, role_title, outcome, difficulty_rating, experience_sentiment, process_days, rounds_summary, topics_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(input.companyName, 120),
        sanitizePlainTextField(input.roleTitle, 140),
        input.outcome,
        Math.min(5, Math.max(1, Math.round(input.difficultyRating))),
        input.experienceSentiment,
        input.processDays ?? null,
        sanitizePlainTextField(input.roundsSummary, 4000),
        JSON.stringify(input.topics ?? []),
        now,
      ],
    );

    const row = this.db.get<ExpRow>(`SELECT * FROM company_interview_experiences WHERE id = ?;`, [id])!;
    return this.mapRow(row);
  }

  getCompanySummary(companyName: string): {
    companyName: string;
    totalReports: number;
    avgDifficulty: number;
    avgProcessDays: number | null;
    offerRatePct: number;
    reports: CompanyInterviewExperience[];
  } {
    const rows = this.db.all<ExpRow>(
      `SELECT * FROM company_interview_experiences WHERE LOWER(company_name) = LOWER(?) ORDER BY created_at DESC;`,
      [companyName.trim()],
    );
    const reports = rows.map((r) => this.mapRow(r));
    if (reports.length === 0) {
      return {
        companyName,
        totalReports: 0,
        avgDifficulty: 0,
        avgProcessDays: null,
        offerRatePct: 0,
        reports: [],
      };
    }

    const avgDifficulty = Number(
      (reports.reduce((s, r) => s + r.difficultyRating, 0) / reports.length).toFixed(2),
    );
    const daysItems = reports.map((r) => r.processDays).filter((d): d is number => d !== null);
    const avgProcessDays = daysItems.length
      ? Math.round(daysItems.reduce((s, d) => s + d, 0) / daysItems.length)
      : null;
    const offers = reports.filter((r) => r.outcome === 'offer').length;

    return {
      companyName,
      totalReports: reports.length,
      avgDifficulty,
      avgProcessDays,
      offerRatePct: Number(((offers / reports.length) * 100).toFixed(1)),
      reports,
    };
  }

  private mapRow(row: ExpRow): CompanyInterviewExperience {
    let topics: string[] = [];
    try {
      topics = JSON.parse(row.topics_json) as string[];
    } catch {
      topics = [];
    }
    return {
      id: row.id,
      companyName: row.company_name,
      roleTitle: row.role_title,
      outcome: row.outcome,
      difficultyRating: row.difficulty_rating,
      experienceSentiment: row.experience_sentiment,
      processDays: row.process_days,
      roundsSummary: row.rounds_summary,
      topics,
      createdAt: row.created_at,
    };
  }
}
