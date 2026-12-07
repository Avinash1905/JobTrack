import {
  generateSortableId,
  NotFoundError,
  nowIso,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import {
  computeDwellHours,
  computeOfferValuation,
  DEFAULT_STAGE_TEMPLATES,
  isTransitionPermitted,
  normalizeStageKey,
  parseJsonList,
  PipelineStagesEngine,
} from './pipeline-stages.engine.js';
import type {
  ActionItemRow,
  ApplicationBoardRow,
  AutomationRuleRow,
  CreateActionItemBody,
  CreateAutomationRuleBody,
  OfferScenarioRow,
  PipelineStageConfigRow,
  PipelineVelocityReport,
  StageTransitionRow,
  TransitionApplicationBody,
  UpdateActionItemBody,
  UpsertOfferScenarioBody,
  UpsertStageConfigBody,
} from './pipeline-stages.types.js';

export class PipelineStagesService {
  private readonly db: DatabaseConnection;
  private readonly engine = new PipelineStagesEngine();

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  ensureDefaultStages(principal: AuthPrincipal): PipelineStageConfigRow[] {
    const existing = this.db.all<PipelineStageConfigRow & Record<string, SqlParam>>(
      `SELECT * FROM pipeline_stage_configs WHERE user_id = ? ORDER BY sort_order ASC;`,
      [principal.userId]
    );
    if (existing.length > 0) return existing;

    const now = nowIso();
    this.db.withTransaction((conn) => {
      for (const tpl of DEFAULT_STAGE_TEMPLATES) {
        conn.run(
          `INSERT INTO pipeline_stage_configs (
             id, user_id, stage_key, label, sort_order, wip_limit, sla_days,
             color_hex, is_terminal, exit_criteria_json, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            generateSortableId('stg'),
            principal.userId,
            tpl.stageKey,
            tpl.label,
            tpl.sortOrder,
            tpl.wipLimit,
            tpl.slaDays,
            tpl.colorHex,
            tpl.isTerminal ? 1 : 0,
            JSON.stringify(tpl.exitCriteria),
            now,
            now,
          ]
        );
      }
    });

    return this.db.all<PipelineStageConfigRow & Record<string, SqlParam>>(
      `SELECT * FROM pipeline_stage_configs WHERE user_id = ? ORDER BY sort_order ASC;`,
      [principal.userId]
    );
  }

  listStageConfigs(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.ensureDefaultStages(principal);
    return rows.map((r) => this.mapStageConfig(r));
  }

  upsertStageConfig(principal: AuthPrincipal, body: UpsertStageConfigBody): Record<string, unknown> {
    this.ensureDefaultStages(principal);
    const id = generateSortableId('stg');
    const now = nowIso();

    this.db.run(
      `INSERT INTO pipeline_stage_configs (
         id, user_id, stage_key, label, sort_order, wip_limit, sla_days,
         color_hex, is_terminal, exit_criteria_json, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, stage_key) DO UPDATE SET
         label = excluded.label,
         sort_order = excluded.sort_order,
         wip_limit = excluded.wip_limit,
         sla_days = excluded.sla_days,
         color_hex = excluded.color_hex,
         is_terminal = excluded.is_terminal,
         exit_criteria_json = excluded.exit_criteria_json,
         updated_at = excluded.updated_at;`,
      [
        id,
        principal.userId,
        body.stageKey,
        sanitizePlainTextField(body.label, 80),
        body.sortOrder,
        body.wipLimit ?? null,
        body.slaDays,
        body.colorHex,
        body.isTerminal ? 1 : 0,
        JSON.stringify(body.exitCriteria),
        now,
        now,
      ]
    );

    const row = this.db.get<PipelineStageConfigRow>(
      `SELECT * FROM pipeline_stage_configs WHERE user_id = ? AND stage_key = ?;`,
      [principal.userId, body.stageKey]
    );
    if (!row) throw new NotFoundError('PipelineStageConfig', body.stageKey);
    return this.mapStageConfig(row);
  }

  getBoardSnapshot(principal: AuthPrincipal): Record<string, unknown> {
    const stages = this.ensureDefaultStages(principal);
    const apps = this.db.all<ApplicationBoardRow & Record<string, SqlParam>>(
      `SELECT id, user_id, company_name, job_title, location, work_mode, status,
              stage_key, priority, expected_salary, offered_salary, match_score,
              applied_at, deadline_at, follow_up_at, stage_entered_at, archived_at, updated_at
       FROM applications
       WHERE user_id = ? AND archived_at IS NULL
       ORDER BY updated_at DESC;`,
      [principal.userId]
    );
    const transitions = this.db.all<StageTransitionRow & Record<string, SqlParam>>(
      `SELECT * FROM pipeline_stage_transitions WHERE user_id = ? ORDER BY transitioned_at DESC LIMIT 300;`,
      [principal.userId]
    );

    const now = nowIso();
    const report = this.engine.buildVelocityReport({
      stages,
      applications: apps,
      transitions,
      referenceIso: now,
    });

    const columns = stages.map((cfg) => {
      const cards = apps
        .filter((a) => normalizeStageKey(a.stage_key) === cfg.stage_key)
        .map((a) => {
          const dwellHours = computeDwellHours(a.stage_entered_at, now);
          const slaBreached = cfg.is_terminal === 0 && dwellHours > cfg.sla_days * 24;
          return {
            id: a.id,
            companyName: a.company_name,
            jobTitle: a.job_title,
            location: a.location,
            workMode: a.work_mode,
            priority: a.priority,
            stageKey: cfg.stage_key,
            expectedSalary: a.expected_salary,
            offeredSalary: a.offered_salary,
            matchScore: a.match_score,
            stageEnteredAt: a.stage_entered_at,
            dwellHours,
            slaBreached,
          };
        });

      return {
        ...this.mapStageConfig(cfg),
        cards,
      };
    });

    return {
      columns,
      velocity: report,
    };
  }

  transitionApplicationStage(
    principal: AuthPrincipal,
    body: TransitionApplicationBody
  ): Record<string, unknown> {
    const stages = this.ensureDefaultStages(principal);
    const app = this.db.get<ApplicationBoardRow>(
      `SELECT * FROM applications WHERE id = ? AND user_id = ?;`,
      [body.applicationId, principal.userId]
    );
    if (!app) throw new NotFoundError('Application', body.applicationId);

    const fromStage = normalizeStageKey(app.stage_key);
    if (!body.bypassStateCheck && !isTransitionPermitted(fromStage, body.toStage)) {
      throw new ValidationError(
        `Invalid pipeline transition from '${fromStage}' to '${body.toStage}'`
      );
    }

    const targetStageCfg = stages.find((s) => s.stage_key === body.toStage);
    if (body.enforceWipLimit && targetStageCfg?.wip_limit !== null && targetStageCfg?.wip_limit !== undefined) {
      const countRow = this.db.get<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM applications
         WHERE user_id = ? AND stage_key = ? AND archived_at IS NULL;`,
        [principal.userId, body.toStage]
      );
      if (Number(countRow?.cnt ?? 0) >= targetStageCfg.wip_limit) {
        throw new ValidationError(
          `WIP limit (${targetStageCfg.wip_limit}) reached for stage '${body.toStage}'`
        );
      }
    }

    const now = nowIso();
    const fromCfg = stages.find((s) => s.stage_key === fromStage);
    const dwellHours = computeDwellHours(app.stage_entered_at, now);
    const slaBreached =
      fromCfg && fromCfg.is_terminal === 0 && dwellHours > fromCfg.sla_days * 24 ? 1 : 0;
    const transitionId = generateSortableId('evt');

    this.db.withTransaction((conn) => {
      conn.run(
        `UPDATE applications
         SET stage_key = ?, status = ?, stage_entered_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?;`,
        [body.toStage, body.toStage, now, now, body.applicationId, principal.userId]
      );

      conn.run(
        `INSERT INTO pipeline_stage_transitions (
           id, user_id, application_id, from_stage, to_stage, dwell_hours,
           sla_breached, transition_reason, actor_role, transitioned_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          transitionId,
          principal.userId,
          body.applicationId,
          fromStage,
          body.toStage,
          dwellHours,
          slaBreached,
          sanitizePlainTextField(body.transitionReason, 500),
          principal.role,
          now,
        ]
      );
    });

    return {
      transitionId,
      applicationId: body.applicationId,
      fromStage,
      toStage: body.toStage,
      dwellHours,
      slaBreached: slaBreached === 1,
      transitionedAt: now,
    };
  }

  listActionItems(principal: AuthPrincipal, applicationId?: string): Array<Record<string, unknown>> {
    const rows = applicationId
      ? this.db.all<ActionItemRow & Record<string, SqlParam>>(
          `SELECT * FROM pipeline_action_items
           WHERE user_id = ? AND application_id = ?
           ORDER BY status ASC, due_at ASC;`,
          [principal.userId, applicationId]
        )
      : this.db.all<ActionItemRow & Record<string, SqlParam>>(
          `SELECT * FROM pipeline_action_items
           WHERE user_id = ?
           ORDER BY status ASC, due_at ASC;`,
          [principal.userId]
        );
    return rows.map((r) => this.mapActionItem(r));
  }

  createActionItem(principal: AuthPrincipal, body: CreateActionItemBody): Record<string, unknown> {
    const app = this.db.get<{ id: string }>(
      `SELECT id FROM applications WHERE id = ? AND user_id = ?;`,
      [body.applicationId, principal.userId]
    );
    if (!app) throw new NotFoundError('Application', body.applicationId);

    const id = generateSortableId('rem');
    const now = nowIso();
    this.db.run(
      `INSERT INTO pipeline_action_items (
         id, user_id, application_id, stage_key, title, item_type, due_at,
         priority, status, completed_at, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', NULL, ?, ?, ?);`,
      [
        id,
        principal.userId,
        body.applicationId,
        body.stageKey,
        sanitizePlainTextField(body.title, 160),
        body.itemType,
        body.dueAt,
        body.priority,
        sanitizePlainTextField(body.notes, 1000),
        now,
        now,
      ]
    );

    const row = this.db.get<ActionItemRow>(
      `SELECT * FROM pipeline_action_items WHERE id = ? AND user_id = ?;`,
      [id, principal.userId]
    );
    if (!row) throw new NotFoundError('PipelineActionItem', id);
    return this.mapActionItem(row);
  }

  updateActionItem(
    principal: AuthPrincipal,
    itemId: string,
    patch: UpdateActionItemBody
  ): Record<string, unknown> {
    const existing = this.db.get<ActionItemRow>(
      `SELECT * FROM pipeline_action_items WHERE id = ? AND user_id = ?;`,
      [itemId, principal.userId]
    );
    if (!existing) throw new NotFoundError('PipelineActionItem', itemId);

    const now = nowIso();
    const nextStatus = patch.status ?? existing.status;
    const completedAt =
      nextStatus === 'completed'
        ? (existing.completed_at ?? now)
        : nextStatus === 'open'
        ? null
        : existing.completed_at;

    this.db.run(
      `UPDATE pipeline_action_items
       SET status = ?, priority = ?, due_at = ?, notes = ?, completed_at = ?, updated_at = ?
       WHERE id = ? AND user_id = ?;`,
      [
        nextStatus,
        patch.priority ?? existing.priority,
        patch.dueAt ?? existing.due_at,
        patch.notes !== undefined ? sanitizePlainTextField(patch.notes, 1000) : existing.notes,
        completedAt,
        now,
        itemId,
        principal.userId,
      ]
    );

    const updated = this.db.get<ActionItemRow>(
      `SELECT * FROM pipeline_action_items WHERE id = ? AND user_id = ?;`,
      [itemId, principal.userId]
    );
    if (!updated) throw new NotFoundError('PipelineActionItem', itemId);
    return this.mapActionItem(updated);
  }

  listOfferScenarios(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<OfferScenarioRow & Record<string, SqlParam>>(
      `SELECT * FROM pipeline_offer_scenarios
       WHERE user_id = ?
       ORDER BY cola_adjusted_comp_usd DESC;`,
      [principal.userId]
    );
    return rows.map((r) => this.mapOfferScenario(r));
  }

  upsertOfferScenario(
    principal: AuthPrincipal,
    body: UpsertOfferScenarioBody
  ): Record<string, unknown> {
    const app = this.db.get<{ id: string }>(
      `SELECT id FROM applications WHERE id = ? AND user_id = ?;`,
      [body.applicationId, principal.userId]
    );
    if (!app) throw new NotFoundError('Application', body.applicationId);

    const val = computeOfferValuation(body);
    const id = generateSortableId('app');
    const now = nowIso();

    this.db.run(
      `INSERT INTO pipeline_offer_scenarios (
         id, user_id, application_id, company_name, role_title, base_salary_usd,
         annual_bonus_usd, equity_annual_usd, sign_on_bonus_usd, cola_index,
         growth_probability, effective_total_comp_usd, cola_adjusted_comp_usd,
         decision_status, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        principal.userId,
        body.applicationId,
        sanitizePlainTextField(body.companyName, 120),
        sanitizePlainTextField(body.roleTitle, 140),
        body.baseSalaryUsd,
        body.annualBonusUsd,
        body.equityAnnualUsd,
        body.signOnBonusUsd,
        body.colaIndex,
        body.growthProbability,
        val.effectiveTotalCompUsd,
        val.colaAdjustedCompUsd,
        body.decisionStatus,
        sanitizePlainTextField(body.notes, 2000),
        now,
        now,
      ]
    );

    const row = this.db.get<OfferScenarioRow>(
      `SELECT * FROM pipeline_offer_scenarios WHERE id = ? AND user_id = ?;`,
      [id, principal.userId]
    );
    if (!row) throw new NotFoundError('PipelineOfferScenario', id);
    return this.mapOfferScenario(row);
  }

  getVelocityAnalytics(principal: AuthPrincipal): PipelineVelocityReport {
    const stages = this.ensureDefaultStages(principal);
    const apps = this.db.all<ApplicationBoardRow & Record<string, SqlParam>>(
      `SELECT id, user_id, company_name, job_title, location, work_mode, status,
              stage_key, priority, expected_salary, offered_salary, match_score,
              applied_at, deadline_at, follow_up_at, stage_entered_at, archived_at, updated_at
       FROM applications
       WHERE user_id = ? AND archived_at IS NULL;`,
      [principal.userId]
    );
    const transitions = this.db.all<StageTransitionRow & Record<string, SqlParam>>(
      `SELECT * FROM pipeline_stage_transitions WHERE user_id = ? ORDER BY transitioned_at DESC LIMIT 500;`,
      [principal.userId]
    );
    return this.engine.buildVelocityReport({
      stages,
      applications: apps,
      transitions,
      referenceIso: nowIso(),
    });
  }

  private mapStageConfig(row: PipelineStageConfigRow): Record<string, unknown> {
    return {
      id: row.id,
      stageKey: row.stage_key,
      label: row.label,
      sortOrder: row.sort_order,
      wipLimit: row.wip_limit,
      slaDays: row.sla_days,
      colorHex: row.color_hex,
      isTerminal: row.is_terminal === 1,
      exitCriteria: parseJsonList(row.exit_criteria_json),
      updatedAt: row.updated_at,
    };
  }

  private mapActionItem(row: ActionItemRow): Record<string, unknown> {
    return {
      id: row.id,
      applicationId: row.application_id,
      stageKey: row.stage_key,
      title: row.title,
      itemType: row.item_type,
      dueAt: row.due_at,
      priority: row.priority,
      status: row.status,
      completedAt: row.completed_at,
      notes: row.notes,
      createdAt: row.created_at,
    };
  }

  private mapOfferScenario(row: OfferScenarioRow): Record<string, unknown> {
    return {
      id: row.id,
      applicationId: row.application_id,
      companyName: row.company_name,
      roleTitle: row.role_title,
      baseSalaryUsd: row.base_salary_usd,
      annualBonusUsd: row.annual_bonus_usd,
      equityAnnualUsd: row.equity_annual_usd,
      signOnBonusUsd: row.sign_on_bonus_usd,
      colaIndex: row.cola_index,
      growthProbability: row.growth_probability,
      effectiveTotalCompUsd: row.effective_total_comp_usd,
      colaAdjustedCompUsd: row.cola_adjusted_comp_usd,
      decisionStatus: row.decision_status,
      notes: row.notes,
      createdAt: row.created_at,
    };
  }

  listAutomationRules(principal: AuthPrincipal): Array<Record<string, unknown>> {
    const rows = this.db.all<AutomationRuleRow & Record<string, SqlParam>>(
      `SELECT * FROM pipeline_automation_rules WHERE user_id = ? ORDER BY created_at DESC;`,
      [principal.userId]
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      triggerEvent: r.trigger_event,
      sourceStageKey: r.source_stage_key,
      actionType: r.action_type,
      isEnabled: r.is_enabled === 1,
      executionCount: r.execution_count,
      createdAt: r.created_at,
    }));
  }

  createAutomationRule(
    principal: AuthPrincipal,
    body: CreateAutomationRuleBody
  ): Record<string, unknown> {
    const id = generateSortableId('flg');
    const now = nowIso();
    this.db.run(
      `INSERT INTO pipeline_automation_rules (
         id, user_id, name, trigger_event, source_stage_key, action_type,
         action_config_json, is_enabled, execution_count, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?);`,
      [
        id,
        principal.userId,
        sanitizePlainTextField(body.name, 120),
        body.triggerEvent,
        body.sourceStageKey ?? null,
        body.actionType,
        JSON.stringify(body.actionConfig),
        body.isEnabled ? 1 : 0,
        now,
        now,
      ]
    );
    return {
      id,
      name: body.name,
      triggerEvent: body.triggerEvent,
      sourceStageKey: body.sourceStageKey ?? null,
      actionType: body.actionType,
      isEnabled: body.isEnabled,
      executionCount: 0,
      createdAt: now,
    };
  }

  runSlaAutomationSweep(principal: AuthPrincipal): Record<string, unknown> {
    const stages = this.ensureDefaultStages(principal);
    const apps = this.db.all<ApplicationBoardRow & Record<string, SqlParam>>(
      `SELECT id, user_id, company_name, job_title, location, work_mode, status,
              stage_key, priority, expected_salary, offered_salary, match_score,
              applied_at, deadline_at, follow_up_at, stage_entered_at, archived_at, updated_at
       FROM applications WHERE user_id = ? AND archived_at IS NULL;`,
      [principal.userId]
    );
    const now = nowIso();
    const dueAt = new Date(Date.now() + 86_400_000).toISOString();
    let createdTasks = 0;

    this.db.withTransaction((conn) => {
      for (const app of apps) {
        const normStage = normalizeStageKey(app.stage_key);
        const cfg = stages.find((s) => s.stage_key === normStage);
        if (!cfg || cfg.is_terminal === 1) continue;
        const dwell = computeDwellHours(app.stage_entered_at, now);
        if (dwell > cfg.sla_days * 24) {
          const existingOpen = conn.get<{ id: string }>(
            `SELECT id FROM pipeline_action_items
             WHERE user_id = ? AND application_id = ? AND status = 'open' AND item_type = 'follow_up' LIMIT 1;`,
            [principal.userId, app.id]
          );
          if (!existingOpen) {
            conn.run(
              `INSERT INTO pipeline_action_items (
                 id, user_id, application_id, stage_key, title, item_type, due_at,
                 priority, status, completed_at, notes, created_at, updated_at
               ) VALUES (?, ?, ?, ?, ?, 'follow_up', ?, 'high', 'open', NULL, ?, ?, ?);`,
              [
                generateSortableId('rem'),
                principal.userId,
                app.id,
                normStage,
                `SLA Follow-up: ${app.company_name} (${normStage})`,
                dueAt,
                `Auto-generated after ${dwell}h dwell exceeding ${cfg.sla_days}d SLA.`,
                now,
                now,
              ]
            );
            createdTasks += 1;
          }
        }
      }
    });

    return {
      sweptAt: now,
      applicationsEvaluated: apps.length,
      followUpTasksCreated: createdTasks,
    };
  }

  getYieldForecast(principal: AuthPrincipal): Record<string, unknown> {
    const apps = this.db.all<ApplicationBoardRow & Record<string, SqlParam>>(
      `SELECT id, user_id, company_name, job_title, location, work_mode, status,
              stage_key, priority, expected_salary, offered_salary, match_score,
              applied_at, deadline_at, follow_up_at, stage_entered_at, archived_at, updated_at
       FROM applications WHERE user_id = ? AND archived_at IS NULL;`,
      [principal.userId]
    );
    return this.engine.forecastYield(apps, nowIso());
  }

  listTransitionHistory(
    principal: AuthPrincipal,
    applicationId?: string
  ): Array<Record<string, unknown>> {
    const rows = applicationId
      ? this.db.all<StageTransitionRow & Record<string, SqlParam>>(
          `SELECT * FROM pipeline_stage_transitions
           WHERE user_id = ? AND application_id = ?
           ORDER BY transitioned_at DESC LIMIT 100;`,
          [principal.userId, applicationId]
        )
      : this.db.all<StageTransitionRow & Record<string, SqlParam>>(
          `SELECT * FROM pipeline_stage_transitions
           WHERE user_id = ?
           ORDER BY transitioned_at DESC LIMIT 150;`,
          [principal.userId]
        );
    return rows.map((r) => ({
      id: r.id,
      applicationId: r.application_id,
      fromStage: r.from_stage,
      toStage: r.to_stage,
      dwellHours: r.dwell_hours,
      slaBreached: r.sla_breached === 1,
      transitionReason: r.transition_reason,
      actorRole: r.actor_role,
      transitionedAt: r.transitioned_at,
    }));
  }

  deleteActionItem(principal: AuthPrincipal, itemId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM pipeline_action_items WHERE id = ? AND user_id = ?;`,
      [itemId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('PipelineActionItem', itemId);
    return { deleted: true, id: itemId };
  }

  deleteOfferScenario(principal: AuthPrincipal, offerId: string): { deleted: true; id: string } {
    const res = this.db.run(
      `DELETE FROM pipeline_offer_scenarios WHERE id = ? AND user_id = ?;`,
      [offerId, principal.userId]
    );
    if (Number(res.changes) === 0) throw new NotFoundError('PipelineOfferScenario', offerId);
    return { deleted: true, id: offerId };
  }

  exportBoardCsv(principal: AuthPrincipal): string {
    const apps = this.db.all<ApplicationBoardRow & Record<string, SqlParam>>(
      `SELECT id, user_id, company_name, job_title, location, work_mode, status,
              stage_key, priority, expected_salary, offered_salary, match_score,
              applied_at, deadline_at, follow_up_at, stage_entered_at, archived_at, updated_at
       FROM applications
       WHERE user_id = ? AND archived_at IS NULL
       ORDER BY updated_at DESC;`,
      [principal.userId]
    );
    const now = nowIso();
    const escapeCsv = (val: unknown): string => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replaceAll('"', '""')}"`
        : s;
    };
    const lines = [
      'id,company_name,job_title,stage_key,priority,work_mode,expected_salary,offered_salary,match_score,dwell_hours',
    ];
    for (const a of apps) {
      lines.push(
        [
          a.id,
          a.company_name,
          a.job_title,
          normalizeStageKey(a.stage_key),
          a.priority,
          a.work_mode,
          a.expected_salary ?? '',
          a.offered_salary ?? '',
          a.match_score ?? '',
          computeDwellHours(a.stage_entered_at, now),
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
    return lines.join('\n');
  }
}
