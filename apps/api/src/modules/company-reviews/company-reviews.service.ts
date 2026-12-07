import {
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
  type PaginationMeta,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import { CompanyReviewsEngine } from './company-reviews.engine.js';
import type {
  CompanyProfileRow,
  CompanyReviewDto,
  CompanyReviewRow,
  CompareCompaniesBody,
  CreateCompanyProfileBody,
  CreateInterviewReviewBody,
  CreateReviewBody,
  EmployerResponseBody,
  EmployerResponseRow,
  FlagReviewBody,
  InterviewReviewRow,
  ListReviewsQuery,
  ModerateReviewBody,
  UpdateReviewBody,
} from './company-reviews.types.js';

export class CompanyReviewsService {
  private readonly engine = new CompanyReviewsEngine();

  constructor(private readonly db: DatabaseConnection) {}

  listCompanies(search?: string) {
    const clauses: string[] = [];
    const params: SqlParam[] = [];
    if (search && search.trim()) {
      clauses.push('(c.name LIKE ? OR c.industry LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db.all<Record<string, unknown>>(
      `SELECT * FROM v_company_review_aggregates_v2 c ${whereSql} ORDER BY review_count DESC, avg_overall DESC`,
      params
    );
    return rows;
  }

  createCompanyProfile(body: CreateCompanyProfileBody) {
    const id = generateSortableId('cmp');
    const now = nowIso();
    const cleanName = sanitizePlainTextField(body.name, 120);
    const slug = (body.slug ?? cleanName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || id;

    this.db.run(
      `INSERT INTO company_review_profiles_v2 (
         id, slug, name, industry, headquarters, size_band, funding_stage,
         remote_policy, website_url, claimed_by_employer, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        slug,
        cleanName,
        sanitizePlainTextField(body.industry, 80),
        sanitizePlainTextField(body.headquarters, 120),
        body.sizeBand,
        body.fundingStage,
        body.remotePolicy,
        body.websiteUrl ?? null,
        now,
        now,
      ]
    );
    return this.getCompanyOrThrow(id);
  }

  listReviews(query: ListReviewsQuery): { items: CompanyReviewDto[]; pagination: PaginationMeta } {
    const clauses = ["moderation_status = 'published'"];
    const params: SqlParam[] = [];

    if (query.companyId) {
      clauses.push('company_id = ?');
      params.push(query.companyId);
    }
    if (query.department) {
      clauses.push('department = ?');
      params.push(query.department);
    }
    if (query.workMode) {
      clauses.push('work_mode = ?');
      params.push(query.workMode);
    }
    if (query.minRating !== undefined) {
      clauses.push('overall_rating >= ?');
      params.push(query.minRating);
    }
    if (query.search && query.search.trim()) {
      clauses.push('(headline LIKE ? OR pros_text LIKE ? OR cons_text LIKE ? OR role_title LIKE ?)');
      const term = `%${query.search.trim()}%`;
      params.push(term, term, term, term);
    }

    const whereSql = clauses.join(' AND ');
    const countRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM company_reviews_v2 WHERE ${whereSql}`,
      params
    );
    const total = countRow?.cnt ?? 0;
    const pagination = buildPaginationMeta(query.page, query.pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;

    const orderBy =
      query.sortBy === 'highest_rated'
        ? 'overall_rating DESC, created_at DESC'
        : query.sortBy === 'lowest_rated'
          ? 'overall_rating ASC, created_at DESC'
          : query.sortBy === 'most_helpful'
            ? 'helpful_count DESC, created_at DESC'
            : 'created_at DESC';

    const rows = this.db.all<CompanyReviewRow>(
      `SELECT * FROM company_reviews_v2 WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...params, pagination.pageSize, offset]
    );
    return { items: rows.map((r) => this.mapReviewRow(r)), pagination };
  }

  createReview(principal: AuthPrincipal, body: CreateReviewBody): CompanyReviewDto {
    this.getCompanyOrThrow(body.companyId);

    const overall = this.engine.computeOverallRating({
      culture: body.cultureRating,
      compensation: body.compensationRating,
      workLife: body.workLifeRating,
      management: body.managementRating,
      careerGrowth: body.careerGrowthRating,
      dei: body.deiRating,
    });

    const recentWindowStart = new Date(Date.now() - 86400_000).toISOString();
    const velocityRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM company_reviews_v2
       WHERE company_id = ? AND created_at >= ?`,
      [body.companyId, recentWindowStart]
    );

    const cleanHeadline = sanitizePlainTextField(body.headline, 160);
    const cleanPros = sanitizePlainTextField(body.prosText, 4000);
    const cleanCons = sanitizePlainTextField(body.consText, 4000);
    const cleanAdvice = sanitizePlainTextField(body.adviceToManagement, 2000);

    const analysis = this.engine.analyzeReviewContent({
      prosText: cleanPros,
      consText: cleanCons,
      employmentStatus: body.employmentStatus,
      tenureMonths: body.tenureMonths,
      overallRating: overall,
      recentReviewsSameCompanyLast24h: velocityRow?.cnt ?? 0,
    });

    const moderationStatus = analysis.brigadingRisk === 'high' ? 'pending' : 'published';
    const id = generateSortableId('rec');
    const now = nowIso();

    this.db.run(
      `INSERT INTO company_reviews_v2 (
         id, company_id, author_user_id, review_type, employment_status, role_title,
         department, location, work_mode, tenure_months, overall_rating,
         culture_rating, compensation_rating, work_life_rating, management_rating,
         career_growth_rating, dei_rating, recommend_to_friend, ceo_approval,
         business_outlook, headline, pros_text, cons_text, advice_to_management,
         base_salary_usd, total_comp_usd, sentiment_score, sentiment_topics_json,
         helpful_count, not_helpful_count, moderation_status, authenticity_score,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)`,
      [
        id,
        body.companyId,
        principal.userId,
        body.reviewType,
        body.employmentStatus,
        sanitizePlainTextField(body.roleTitle, 120),
        sanitizePlainTextField(body.department, 80),
        sanitizePlainTextField(body.location, 100),
        body.workMode,
        body.tenureMonths,
        overall,
        body.cultureRating,
        body.compensationRating,
        body.workLifeRating,
        body.managementRating,
        body.careerGrowthRating,
        body.deiRating,
        body.recommendToFriend ? 1 : 0,
        body.ceoApproval,
        body.businessOutlook,
        cleanHeadline,
        cleanPros,
        cleanCons,
        cleanAdvice,
        body.baseSalaryUsd ?? null,
        body.totalCompUsd ?? null,
        analysis.sentimentScore,
        JSON.stringify(analysis.topics),
        moderationStatus,
        analysis.authenticityScore,
        now,
        now,
      ]
    );

    const row = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [id]);
    if (!row) {
      throw new NotFoundError('Company review', id);
    }
    return this.mapReviewRow(row);
  }

  updateReview(principal: AuthPrincipal, reviewId: string, body: UpdateReviewBody): CompanyReviewDto {
    const existing = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    if (!existing) {
      throw new NotFoundError('Company review', reviewId);
    }
    if (existing.author_user_id !== principal.userId && principal.role !== 'admin') {
      throw new ValidationError('Only the review author or an administrator may edit this review');
    }

    const nextCulture = body.cultureRating ?? existing.culture_rating;
    const nextComp = body.compensationRating ?? existing.compensation_rating;
    const nextWlb = body.workLifeRating ?? existing.work_life_rating;
    const nextMgmt = body.managementRating ?? existing.management_rating;
    const nextGrowth = body.careerGrowthRating ?? existing.career_growth_rating;
    const nextDei = body.deiRating ?? existing.dei_rating;
    const nextOverall = this.engine.computeOverallRating({
      culture: nextCulture,
      compensation: nextComp,
      workLife: nextWlb,
      management: nextMgmt,
      careerGrowth: nextGrowth,
      dei: nextDei,
    });

    const nextPros = body.prosText !== undefined ? sanitizePlainTextField(body.prosText, 4000) : existing.pros_text;
    const nextCons = body.consText !== undefined ? sanitizePlainTextField(body.consText, 4000) : existing.cons_text;
    const analysis = this.engine.analyzeReviewContent({
      prosText: nextPros,
      consText: nextCons,
      employmentStatus: existing.employment_status,
      tenureMonths: existing.tenure_months,
      overallRating: nextOverall,
      recentReviewsSameCompanyLast24h: 0,
    });

    const now = nowIso();
    this.db.run(
      `UPDATE company_reviews_v2
       SET headline = ?, pros_text = ?, cons_text = ?, advice_to_management = ?,
           overall_rating = ?, culture_rating = ?, compensation_rating = ?, work_life_rating = ?,
           management_rating = ?, career_growth_rating = ?, dei_rating = ?,
           sentiment_score = ?, sentiment_topics_json = ?, updated_at = ?
       WHERE id = ?`,
      [
        body.headline !== undefined ? sanitizePlainTextField(body.headline, 160) : existing.headline,
        nextPros,
        nextCons,
        body.adviceToManagement !== undefined
          ? sanitizePlainTextField(body.adviceToManagement, 2000)
          : existing.advice_to_management,
        nextOverall,
        nextCulture,
        nextComp,
        nextWlb,
        nextMgmt,
        nextGrowth,
        nextDei,
        analysis.sentimentScore,
        JSON.stringify(analysis.topics),
        now,
        reviewId,
      ]
    );

    const updated = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    if (!updated) throw new NotFoundError('Company review', reviewId);
    return this.mapReviewRow(updated);
  }

  deleteReview(principal: AuthPrincipal, reviewId: string): { deleted: boolean } {
    const existing = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    if (!existing) {
      throw new NotFoundError('Company review', reviewId);
    }
    if (existing.author_user_id !== principal.userId && principal.role !== 'admin') {
      throw new ValidationError('Only the author or an administrator may delete this review');
    }
    this.db.run(`DELETE FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    return { deleted: true };
  }

  voteReview(principal: AuthPrincipal, reviewId: string, body: { voteType: 'helpful' | 'not_helpful' }) {
    const existing = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    if (!existing) {
      throw new NotFoundError('Company review', reviewId);
    }
    const now = nowIso();
    this.db.withTransaction((conn) => {
      conn.run(`DELETE FROM company_review_votes_v2 WHERE review_id = ? AND user_id = ?`, [
        reviewId,
        principal.userId,
      ]);
      conn.run(
        `INSERT INTO company_review_votes_v2 (review_id, user_id, vote_type, created_at)
         VALUES (?, ?, ?, ?)`,
        [reviewId, principal.userId, body.voteType, now]
      );
    });
    const refreshed = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    return {
      reviewId,
      helpfulCount: refreshed?.helpful_count ?? existing.helpful_count,
      notHelpfulCount: refreshed?.not_helpful_count ?? existing.not_helpful_count,
    };
  }

  flagReview(principal: AuthPrincipal, reviewId: string, body: FlagReviewBody) {
    const existing = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    if (!existing) {
      throw new NotFoundError('Company review', reviewId);
    }
    const flagId = generateSortableId('flg');
    const now = nowIso();
    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO company_review_flags_v2 (
           id, review_id, reporter_user_id, reason_code, details, status, created_at
         ) VALUES (?, ?, ?, ?, ?, 'open', ?)`,
        [flagId, reviewId, principal.userId, body.reasonCode, sanitizePlainTextField(body.details, 1000), now]
      );
      const openFlags = conn.get<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM company_review_flags_v2 WHERE review_id = ? AND status = 'open'`,
        [reviewId]
      );
      if ((openFlags?.cnt ?? 0) >= 3 && existing.moderation_status === 'published') {
        conn.run(`UPDATE company_reviews_v2 SET moderation_status = 'flagged', updated_at = ? WHERE id = ?`, [
          now,
          reviewId,
        ]);
      }
    });
    return { flagId, reviewId, status: 'open' };
  }

  addEmployerResponse(principal: AuthPrincipal, reviewId: string, body: EmployerResponseBody) {
    const review = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    if (!review) {
      throw new NotFoundError('Company review', reviewId);
    }
    const id = generateSortableId('nte');
    const now = nowIso();
    const title = sanitizePlainTextField(body.responderTitle, 100);
    const responseBody = sanitizePlainTextField(body.responseBody, 2500);

    this.db.run(
      `INSERT INTO company_employer_responses_v2 (
         id, review_id, company_id, responder_user_id, responder_title, response_body, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(review_id) DO UPDATE SET
         responder_title = excluded.responder_title,
         response_body = excluded.response_body,
         updated_at = excluded.updated_at`,
      [id, reviewId, review.company_id, principal.userId, title, responseBody, now, now]
    );
    const saved = this.db.get<EmployerResponseRow>(
      `SELECT * FROM company_employer_responses_v2 WHERE review_id = ?`,
      [reviewId]
    );
    return saved;
  }

  moderateReview(principal: AuthPrincipal, reviewId: string, body: ModerateReviewBody) {
    const review = this.db.get<CompanyReviewRow>(`SELECT * FROM company_reviews_v2 WHERE id = ?`, [reviewId]);
    if (!review) {
      throw new NotFoundError('Company review', reviewId);
    }
    const now = nowIso();
    this.db.withTransaction((conn) => {
      conn.run(`UPDATE company_reviews_v2 SET moderation_status = ?, updated_at = ? WHERE id = ?`, [
        body.status,
        now,
        reviewId,
      ]);
      if (body.flagId) {
        conn.run(
          `UPDATE company_review_flags_v2
           SET status = ?, reviewed_by = ?, reviewed_at = ?
           WHERE id = ?`,
          [
            body.status === 'removed' ? 'reviewed_actioned' : 'reviewed_dismissed',
            principal.userId,
            now,
            body.flagId,
          ]
        );
      }
    });
    return { reviewId, moderationStatus: body.status, updatedAt: now };
  }

  createInterviewReview(principal: AuthPrincipal, body: CreateInterviewReviewBody) {
    this.getCompanyOrThrow(body.companyId);
    const id = generateSortableId('int');
    const now = nowIso();
    this.db.run(
      `INSERT INTO company_interview_reviews_v2 (
         id, company_id, author_user_id, role_title, level_band, application_source,
         interview_outcome, experience_sentiment, difficulty_score, rounds_count, process_days,
         stages_json, sample_questions_json, prep_notes, helpful_count, moderation_status, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'published', ?)`,
      [
        id,
        body.companyId,
        principal.userId,
        sanitizePlainTextField(body.roleTitle, 120),
        body.levelBand,
        body.applicationSource,
        body.interviewOutcome,
        body.experienceSentiment,
        body.difficultyScore,
        body.roundsCount,
        body.processDays,
        JSON.stringify(body.stages.map((s) => sanitizePlainTextField(s, 80))),
        JSON.stringify(body.sampleQuestions.map((q) => sanitizePlainTextField(q, 300))),
        sanitizePlainTextField(body.prepNotes, 2000),
        now,
      ]
    );
    const row = this.db.get<InterviewReviewRow>(`SELECT * FROM company_interview_reviews_v2 WHERE id = ?`, [id]);
    return row;
  }

  getCompanyScorecard(companyId: string) {
    const company = this.getCompanyOrThrow(companyId);
    const rows = this.db.all<CompanyReviewRow>(
      `SELECT * FROM company_reviews_v2 WHERE company_id = ? AND moderation_status = 'published'`,
      [companyId]
    );
    const scorecard = this.engine.buildScorecard(companyId, rows);
    const interviewStats = this.db.get<Record<string, unknown>>(
      `SELECT * FROM v_company_interview_benchmarks_v2 WHERE company_id = ?`,
      [companyId]
    );
    return { company, scorecard, interviewStats: interviewStats ?? null };
  }

  compareCompanies(body: CompareCompaniesBody) {
    const weights = body.weights ?? {
      culture: 2,
      compensation: 2,
      workLife: 2,
      management: 1.5,
      careerGrowth: 1.5,
      dei: 1,
    };
    const results = body.companyIds.map((companyId) => {
      const company = this.getCompanyOrThrow(companyId);
      const rows = this.db.all<CompanyReviewRow>(
        `SELECT * FROM company_reviews_v2 WHERE company_id = ? AND moderation_status = 'published'`,
        [companyId]
      );
      const scorecard = this.engine.buildScorecard(companyId, rows);
      const cultureFitScore = this.engine.computeCultureFit(scorecard.dimensionAverages, weights);
      return {
        companyId: company.id,
        name: company.name,
        industry: company.industry,
        remotePolicy: company.remote_policy,
        reviewCount: scorecard.reviewCount,
        bayesianScore: scorecard.bayesianScore,
        recencyWeightedScore: scorecard.recencyWeightedScore,
        cultureFitScore,
        recommendPct: scorecard.recommendPct,
        dimensionAverages: scorecard.dimensionAverages,
        medianTotalCompUsd: scorecard.compensationStats.medianTotalCompUsd,
      };
    });
    results.sort((a, b) => b.cultureFitScore - a.cultureFitScore);
    return { weights, comparisons: results };
  }

  exportCompanyReviewsCsv(companyId: string): string {
    this.getCompanyOrThrow(companyId);
    const rows = this.db.all<CompanyReviewRow>(
      `SELECT * FROM company_reviews_v2 WHERE company_id = ? AND moderation_status = 'published' ORDER BY created_at DESC`,
      [companyId]
    );
    const header = [
      'id',
      'role_title',
      'department',
      'work_mode',
      'overall_rating',
      'culture_rating',
      'compensation_rating',
      'work_life_rating',
      'sentiment_score',
      'recommend_to_friend',
      'created_at',
    ].join(',');
    const lines = rows.map((r) =>
      [
        r.id,
        `"${r.role_title.replaceAll('"', '""')}"`,
        `"${r.department.replaceAll('"', '""')}"`,
        r.work_mode,
        r.overall_rating,
        r.culture_rating,
        r.compensation_rating,
        r.work_life_rating,
        r.sentiment_score,
        r.recommend_to_friend,
        r.created_at,
      ].join(',')
    );
    return [header, ...lines].join('\n');
  }

  private getCompanyOrThrow(companyId: string): CompanyProfileRow {
    const company = this.db.get<CompanyProfileRow>(`SELECT * FROM company_review_profiles_v2 WHERE id = ?`, [companyId]);
    if (!company) {
      throw new NotFoundError('Company profile', companyId);
    }
    return company;
  }

  private mapReviewRow(row: CompanyReviewRow): CompanyReviewDto {
    let topics: string[] = [];
    try {
      const parsed = JSON.parse(row.sentiment_topics_json) as unknown;
      if (Array.isArray(parsed)) {
        topics = parsed.filter((t): t is string => typeof t === 'string');
      }
    } catch {
      topics = [];
    }
    return {
      id: row.id,
      companyId: row.company_id,
      reviewType: row.review_type,
      employmentStatus: row.employment_status,
      roleTitle: row.role_title,
      department: row.department,
      location: row.location,
      workMode: row.work_mode,
      tenureMonths: row.tenure_months,
      overallRating: row.overall_rating,
      dimensions: {
        culture: row.culture_rating,
        compensation: row.compensation_rating,
        workLife: row.work_life_rating,
        management: row.management_rating,
        careerGrowth: row.career_growth_rating,
        dei: row.dei_rating,
      },
      recommendToFriend: row.recommend_to_friend === 1,
      ceoApproval: row.ceo_approval,
      businessOutlook: row.business_outlook,
      headline: row.headline,
      prosText: row.pros_text,
      consText: row.cons_text,
      adviceToManagement: row.advice_to_management,
      baseSalaryUsd: row.base_salary_usd,
      totalCompUsd: row.total_comp_usd,
      sentimentScore: row.sentiment_score,
      sentimentTopics: topics,
      helpfulCount: row.helpful_count,
      notHelpfulCount: row.not_helpful_count,
      moderationStatus: row.moderation_status,
      authenticityScore: row.authenticity_score,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
