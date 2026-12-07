import {
  addDays,
  buildPaginationMeta,
  generateSortableId,
  NotFoundError,
  nowIso,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  aggregateCultureSignals,
  buildCompanyComparisonMatrix,
  buildCompanyInterviewPlaybook,
  computeDossierCompletenessPct,
  rankContactFollowUpQueue,
} from './company-directory.engine.js';
import type {
  AddCultureReviewInputSchema,
  AddInterviewIntelInputSchema,
  CompanyContactRow,
  CompanyCultureReviewRow,
  CompanyDossierRow,
  CompanyInterviewIntelRow,
  CompanyProfileRow,
  CompanyWatchlistAlertRow,
  CompareCompaniesInputSchema,
  CreateCompanyProfileInputSchema,
  ListCompaniesQuerySchema,
  UpdateCompanyProfileInputSchema,
  UpsertContactInputSchema,
  UpsertDossierInputSchema,
} from './company-directory.types.js';
import type { z } from 'zod';

function parseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

function makeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'company'
  );
}

export class CompanyDirectoryService {
  constructor(private readonly db: DatabaseConnection) {}

  private getCompanyOrThrow(principal: AuthPrincipal, companyId: string): CompanyProfileRow {
    const row = this.db.get<CompanyProfileRow>(
      'SELECT * FROM company_profiles_v2 WHERE id = ?;',
      [companyId]
    );
    if (!row) {
      throw new NotFoundError('CompanyProfile', companyId);
    }
    if (principal.role !== 'admin' && row.user_id !== principal.userId) {
      throw new NotFoundError('CompanyProfile', companyId);
    }
    return row;
  }

  private refreshCompleteness(companyId: string): number {
    const profile = this.db.get<CompanyProfileRow>(
      'SELECT * FROM company_profiles_v2 WHERE id = ?;',
      [companyId]
    );
    if (!profile) return 0;
    const dossier = this.db.get<CompanyDossierRow>(
      'SELECT * FROM company_research_dossiers_v2 WHERE company_id = ?;',
      [companyId]
    );
    const contactsCnt =
      this.db.get<{ cnt: number }>(
        'SELECT COUNT(*) AS cnt FROM company_contacts_v2 WHERE company_id = ?;',
        [companyId]
      )?.cnt ?? 0;
    const intelCnt =
      this.db.get<{ cnt: number }>(
        'SELECT COUNT(*) AS cnt FROM company_interview_intel_v2 WHERE company_id = ?;',
        [companyId]
      )?.cnt ?? 0;

    const pct = computeDossierCompletenessPct(profile, dossier, contactsCnt, intelCnt);
    this.db.run(
      'UPDATE company_profiles_v2 SET research_completeness_pct = ?, updated_at = ? WHERE id = ?;',
      [pct, nowIso(), companyId]
    );
    return pct;
  }

  private formatProfile(row: CompanyProfileRow) {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      domain: row.domain,
      industry: row.industry,
      fundingStage: row.funding_stage,
      headcountBand: row.headcount_band,
      headquarters: row.headquarters,
      remotePolicy: row.remote_policy,
      priorityTier: row.priority_tier,
      isWatchlisted: row.is_watchlisted === 1,
      techStack: parseArray(row.tech_stack_json),
      engineeringBlogUrl: row.engineering_blog_url,
      careersUrl: row.careers_url,
      glassdoorScore: row.glassdoor_score,
      compensationPercentile: row.compensation_percentile,
      stabilityScore: row.stability_score,
      researchCompletenessPct: row.research_completeness_pct,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  createCompany(
    principal: AuthPrincipal,
    input: z.infer<typeof CreateCompanyProfileInputSchema>
  ) {
    const id = generateSortableId('cmp');
    const now = nowIso();
    const baseSlug = makeSlug(input.name);
    const existingSlug = this.db.get<{ id: string }>(
      'SELECT id FROM company_profiles_v2 WHERE user_id = ? AND slug = ?;',
      [principal.userId, baseSlug]
    );
    const slug = existingSlug ? `${baseSlug}-${id.slice(-5).toLowerCase()}` : baseSlug;

    this.db.run(
      `INSERT INTO company_profiles_v2 (
        id, user_id, organization_id, name, slug, domain, industry, funding_stage,
        headcount_band, headquarters, remote_policy, priority_tier, is_watchlisted,
        tech_stack_json, engineering_blog_url, careers_url, glassdoor_score,
        compensation_percentile, stability_score, research_completeness_pct,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        principal.organizationId ?? null,
        sanitizePlainTextField(input.name, 140),
        slug,
        sanitizePlainTextField(input.domain, 140),
        sanitizePlainTextField(input.industry, 100),
        input.fundingStage,
        input.headcountBand,
        sanitizePlainTextField(input.headquarters, 120),
        input.remotePolicy,
        input.priorityTier,
        input.isWatchlisted ? 1 : 0,
        JSON.stringify(input.techStack),
        input.engineeringBlogUrl ?? null,
        input.careersUrl ?? null,
        input.glassdoorScore,
        input.compensationPercentile,
        input.stabilityScore,
        input.techStack.length >= 3 ? 25 : 10,
        now,
        now,
      ]
    );

    return this.formatProfile(this.getCompanyOrThrow(principal, id));
  }

  listCompanies(
    principal: AuthPrincipal,
    query: z.infer<typeof ListCompaniesQuerySchema>
  ) {
    const clauses: string[] = [];
    const params: SqlParam[] = [];
    if (principal.role !== 'admin') {
      clauses.push('user_id = ?');
      params.push(principal.userId);
    }
    if (query.tier) {
      clauses.push('priority_tier = ?');
      params.push(query.tier);
    }
    if (query.industry) {
      clauses.push('LOWER(industry) = LOWER(?)');
      params.push(query.industry);
    }
    if (query.remotePolicy) {
      clauses.push('remote_policy = ?');
      params.push(query.remotePolicy);
    }
    if (query.watchlistedOnly) {
      clauses.push('is_watchlisted = 1');
    }
    if (query.search) {
      clauses.push('(LOWER(name) LIKE ? OR LOWER(industry) LIKE ? OR LOWER(tech_stack_json) LIKE ?)');
      const pat = `%${query.search.toLowerCase()}%`;
      params.push(pat, pat, pat);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const total =
      this.db.get<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM company_profiles_v2 ${whereSql};`,
        params
      )?.cnt ?? 0;

    const pagination = buildPaginationMeta(query.page, query.pageSize, total);
    const offset = (pagination.page - 1) * pagination.pageSize;
    const rows = this.db.all<CompanyProfileRow>(
      `SELECT * FROM company_profiles_v2 ${whereSql}
       ORDER BY CASE priority_tier WHEN 'tier_1' THEN 1 WHEN 'tier_2' THEN 2 WHEN 'tier_3' THEN 3 ELSE 4 END,
                updated_at DESC
       LIMIT ? OFFSET ?;`,
      [...params, pagination.pageSize, offset]
    );

    return {
      items: rows.map((r) => this.formatProfile(r)),
      pagination,
    };
  }

  updateCompany(
    principal: AuthPrincipal,
    companyId: string,
    input: z.infer<typeof UpdateCompanyProfileInputSchema>
  ) {
    const existing = this.getCompanyOrThrow(principal, companyId);
    const now = nowIso();
    this.db.run(
      `UPDATE company_profiles_v2
       SET industry = ?, funding_stage = ?, remote_policy = ?, priority_tier = ?,
           is_watchlisted = ?, tech_stack_json = ?, glassdoor_score = ?,
           compensation_percentile = ?, stability_score = ?, updated_at = ?
       WHERE id = ?;`,
      [
        input.industry ? sanitizePlainTextField(input.industry, 100) : existing.industry,
        input.fundingStage ?? existing.funding_stage,
        input.remotePolicy ?? existing.remote_policy,
        input.priorityTier ?? existing.priority_tier,
        input.isWatchlisted === undefined ? existing.is_watchlisted : input.isWatchlisted ? 1 : 0,
        input.techStack ? JSON.stringify(input.techStack) : existing.tech_stack_json,
        input.glassdoorScore ?? existing.glassdoor_score,
        input.compensationPercentile ?? existing.compensation_percentile,
        input.stabilityScore ?? existing.stability_score,
        now,
        companyId,
      ]
    );
    this.refreshCompleteness(companyId);
    return this.formatProfile(this.getCompanyOrThrow(principal, companyId));
  }

  upsertDossier(
    principal: AuthPrincipal,
    companyId: string,
    input: z.infer<typeof UpsertDossierInputSchema>
  ) {
    this.getCompanyOrThrow(principal, companyId);
    const now = nowIso();
    const id = generateSortableId('cmp');
    this.db.run(
      `INSERT INTO company_research_dossiers_v2 (
        id, company_id, user_id, mission_summary, business_model, competitive_moat,
        funding_runway_months, key_products_json, competitors_json, target_teams_json,
        recent_signals_json, why_this_company_pitch, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(company_id) DO UPDATE SET
        mission_summary = excluded.mission_summary,
        business_model = excluded.business_model,
        competitive_moat = excluded.competitive_moat,
        funding_runway_months = excluded.funding_runway_months,
        key_products_json = excluded.key_products_json,
        competitors_json = excluded.competitors_json,
        target_teams_json = excluded.target_teams_json,
        recent_signals_json = excluded.recent_signals_json,
        why_this_company_pitch = excluded.why_this_company_pitch,
        updated_at = excluded.updated_at;`,
      [
        id,
        companyId,
        principal.userId,
        sanitizePlainTextField(input.missionSummary, 4000),
        sanitizePlainTextField(input.businessModel, 4000),
        sanitizePlainTextField(input.competitiveMoat, 4000),
        input.fundingRunwayMonths ?? null,
        JSON.stringify(input.keyProducts),
        JSON.stringify(input.competitors),
        JSON.stringify(input.targetTeams),
        JSON.stringify(input.recentSignals),
        sanitizePlainTextField(input.whyThisCompanyPitch, 4000),
        now,
      ]
    );

    const completeness = this.refreshCompleteness(companyId);
    return {
      companyId,
      researchCompletenessPct: completeness,
      updatedAt: now,
    };
  }

  getCompanyWorkspace(principal: AuthPrincipal, companyId: string) {
    const profile = this.getCompanyOrThrow(principal, companyId);
    const dossier = this.db.get<CompanyDossierRow>(
      'SELECT * FROM company_research_dossiers_v2 WHERE company_id = ?;',
      [companyId]
    );
    const reviews = this.db.all<CompanyCultureReviewRow>(
      'SELECT * FROM company_culture_reviews_v2 WHERE company_id = ? ORDER BY created_at DESC;',
      [companyId]
    );
    const intel = this.db.all<CompanyInterviewIntelRow>(
      'SELECT * FROM company_interview_intel_v2 WHERE company_id = ? ORDER BY created_at DESC;',
      [companyId]
    );
    const contacts = this.db.all<CompanyContactRow>(
      'SELECT * FROM company_contacts_v2 WHERE company_id = ? ORDER BY warmth_score DESC;',
      [companyId]
    );
    const alerts = this.db.all<CompanyWatchlistAlertRow>(
      'SELECT * FROM company_watchlist_alerts_v2 WHERE company_id = ? ORDER BY detected_at DESC;',
      [companyId]
    );

    return {
      profile: this.formatProfile(profile),
      dossier: dossier
        ? {
            missionSummary: dossier.mission_summary,
            businessModel: dossier.business_model,
            competitiveMoat: dossier.competitive_moat,
            fundingRunwayMonths: dossier.funding_runway_months,
            keyProducts: parseArray(dossier.key_products_json),
            competitors: parseArray(dossier.competitors_json),
            targetTeams: parseArray(dossier.target_teams_json),
            recentSignals: parseArray(dossier.recent_signals_json),
            whyThisCompanyPitch: dossier.why_this_company_pitch,
            updatedAt: dossier.updated_at,
          }
        : null,
      cultureSummary: aggregateCultureSignals(reviews, profile.glassdoor_score),
      reviews,
      interviewPlaybook: buildCompanyInterviewPlaybook(profile, intel),
      contacts,
      alerts,
    };
  }

  addCultureReview(
    principal: AuthPrincipal,
    companyId: string,
    input: z.infer<typeof AddCultureReviewInputSchema>
  ) {
    this.getCompanyOrThrow(principal, companyId);
    const id = generateSortableId('evt');
    const now = nowIso();
    this.db.run(
      `INSERT INTO company_culture_reviews_v2 (
        id, company_id, user_id, role_context, engineering_autonomy, work_life_balance,
        comp_fairness, mentorship_quality, promotion_clarity, interview_difficulty,
        interview_experience_score, pros, cons, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        companyId,
        principal.userId,
        sanitizePlainTextField(input.roleContext, 100),
        input.engineeringAutonomy,
        input.workLifeBalance,
        input.compFairness,
        input.mentorshipQuality,
        input.promotionClarity,
        input.interviewDifficulty,
        input.interviewExperienceScore,
        sanitizePlainTextField(input.pros, 2000),
        sanitizePlainTextField(input.cons, 2000),
        now,
      ]
    );

    const allReviews = this.db.all<CompanyCultureReviewRow>(
      'SELECT * FROM company_culture_reviews_v2 WHERE company_id = ?;',
      [companyId]
    );
    return {
      reviewId: id,
      cultureSummary: aggregateCultureSignals(allReviews),
    };
  }

  addInterviewIntel(
    principal: AuthPrincipal,
    companyId: string,
    input: z.infer<typeof AddInterviewIntelInputSchema>
  ) {
    const company = this.getCompanyOrThrow(principal, companyId);
    const id = generateSortableId('int');
    const now = nowIso();
    this.db.run(
      `INSERT INTO company_interview_intel_v2 (
        id, company_id, user_id, role_family, round_name, round_format,
        duration_minutes, topics_json, sample_questions_json, difficulty_rating,
        pass_rate_estimate, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        companyId,
        principal.userId,
        sanitizePlainTextField(input.roleFamily, 100),
        sanitizePlainTextField(input.roundName, 120),
        input.roundFormat,
        input.durationMinutes,
        JSON.stringify(input.topics),
        JSON.stringify(input.sampleQuestions),
        input.difficultyRating,
        input.passRateEstimate,
        sanitizePlainTextField(input.notes, 3000),
        now,
      ]
    );
    this.refreshCompleteness(companyId);
    const intel = this.db.all<CompanyInterviewIntelRow>(
      'SELECT * FROM company_interview_intel_v2 WHERE company_id = ?;',
      [companyId]
    );
    return buildCompanyInterviewPlaybook(company, intel, input.roleFamily);
  }

  addContact(
    principal: AuthPrincipal,
    companyId: string,
    input: z.infer<typeof UpsertContactInputSchema>
  ) {
    this.getCompanyOrThrow(principal, companyId);
    const id = generateSortableId('rec');
    const now = nowIso();
    const followUpAt = input.nextFollowUpDays ? addDays(now, input.nextFollowUpDays) : addDays(now, 7);
    this.db.run(
      `INSERT INTO company_contacts_v2 (
        id, company_id, user_id, full_name, title, department, relationship_type,
        warmth_score, linkedin_url, email, outreach_status, last_contacted_at,
        next_follow_up_at, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        companyId,
        principal.userId,
        sanitizePlainTextField(input.fullName, 120),
        sanitizePlainTextField(input.title, 120),
        sanitizePlainTextField(input.department, 100),
        input.relationshipType,
        input.warmthScore,
        input.linkedinUrl ?? null,
        input.email ?? null,
        input.outreachStatus,
        input.outreachStatus === 'identified' ? null : now,
        followUpAt,
        sanitizePlainTextField(input.notes, 3000),
        now,
        now,
      ]
    );
    this.refreshCompleteness(companyId);
    return this.db.get<CompanyContactRow>(
      'SELECT * FROM company_contacts_v2 WHERE id = ?;',
      [id]
    );
  }

  getFollowUpQueue(principal: AuthPrincipal) {
    const companies = this.db.all<CompanyProfileRow>(
      'SELECT * FROM company_profiles_v2 WHERE user_id = ?;',
      [principal.userId]
    );
    const contacts = this.db.all<CompanyContactRow>(
      'SELECT * FROM company_contacts_v2 WHERE user_id = ?;',
      [principal.userId]
    );
    const companyMap = new Map<string, CompanyProfileRow>();
    for (const c of companies) companyMap.set(c.id, c);
    return rankContactFollowUpQueue(contacts, companyMap);
  }

  compareTargets(
    principal: AuthPrincipal,
    input: z.infer<typeof CompareCompaniesInputSchema>
  ) {
    const companies: CompanyProfileRow[] = [];
    const reviewsMap = new Map<string, CompanyCultureReviewRow[]>();
    for (const id of input.companyIds) {
      const cmp = this.getCompanyOrThrow(principal, id);
      companies.push(cmp);
      const reviews = this.db.all<CompanyCultureReviewRow>(
        'SELECT * FROM company_culture_reviews_v2 WHERE company_id = ?;',
        [id]
      );
      reviewsMap.set(id, reviews);
    }
    return buildCompanyComparisonMatrix(
      companies,
      reviewsMap,
      input.candidateSkills,
      input.preferredRemotePolicy
    );
  }

  exportCompanyDossierMarkdown(principal: AuthPrincipal, companyId: string): string {
    const workspace = this.getCompanyWorkspace(principal, companyId);
    const lines: string[] = [
      `# ${workspace.profile.name} (${workspace.profile.priorityTier.toUpperCase()})`,
      `- **Industry:** ${workspace.profile.industry} | **Stage:** ${workspace.profile.fundingStage} | **Remote:** ${workspace.profile.remotePolicy}`,
      `- **Comp Percentile:** P${workspace.profile.compensationPercentile} | **Stability:** ${workspace.profile.stabilityScore}/100`,
      `- **Tech Stack:** ${workspace.profile.techStack.join(', ') || 'Not specified'}`,
      '',
      '## Research Dossier',
      workspace.dossier ? workspace.dossier.missionSummary || '_No mission summary yet_' : '_No dossier logged_',
      '',
      `## Culture Score (${workspace.cultureSummary.overallCultureScore}/5 across ${workspace.cultureSummary.reviewCount} reviews)`,
      `- Autonomy: ${workspace.cultureSummary.autonomyAvg} | WLB: ${workspace.cultureSummary.workLifeAvg} | Comp Fairness: ${workspace.cultureSummary.compFairnessAvg}`,
      '',
      `## Interview Playbook (${workspace.interviewPlaybook.totalRoundsLogged} rounds logged)`,
      ...workspace.interviewPlaybook.roundBreakdown.map(
        (r) => `- **${r.roundName}** (${r.roundFormat}, ${r.durationMinutes}m, Diff ${r.difficultyRating}/5)`
      ),
    ];
    return lines.join('\n');
  }
}
