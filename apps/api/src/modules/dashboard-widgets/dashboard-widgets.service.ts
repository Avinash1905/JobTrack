import { generateSortableId, NotFoundError, nowIso } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';
import { DashboardWidgetsEngine } from './dashboard-widgets.engine.js';
import type {
  ActionFeedRow,
  AddWidgetBody,
  BatchLayoutBody,
  CreateActionBody,
  CreatePinBody,
  CreateWorkspaceBody,
  PinnedItemRow,
  TelemetryEventBody,
  UpdateActionStatusBody,
  UpdateWidgetBody,
  WidgetRow,
  WorkspaceRow,
} from './dashboard-widgets.types.js';

export class DashboardWidgetsService {
  private readonly engine = new DashboardWidgetsEngine();

  constructor(private readonly db: DatabaseConnection) {}

  listWorkspaces(principal: AuthPrincipal) {
    this.ensureDefaultWorkspace(principal.userId);
    return this.db.all<Record<string, unknown>>(
      `SELECT * FROM v_dashboard_workspace_summary_v2 WHERE user_id = ? ORDER BY is_default DESC, updated_at DESC`,
      [principal.userId]
    );
  }

  createWorkspace(principal: AuthPrincipal, body: CreateWorkspaceBody) {
    const id = generateSortableId('prf');
    const now = nowIso();
    const cleanName = sanitizePlainTextField(body.name, 80);

    this.db.withTransaction((conn) => {
      if (body.setAsDefault) {
        conn.run(`UPDATE dashboard_workspaces_v2 SET is_default = 0 WHERE user_id = ?`, [principal.userId]);
      }
      conn.run(
        `INSERT INTO dashboard_workspaces_v2 (
           id, user_id, name, template_key, columns_count, refresh_interval_sec,
           density, is_default, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          principal.userId,
          cleanName,
          body.templateKey,
          body.columnsCount,
          body.refreshIntervalSec,
          body.density,
          body.setAsDefault ? 1 : 0,
          now,
          now,
        ]
      );

      if (body.templateKey !== 'custom') {
        const specs = this.engine.getTemplateWidgets(body.templateKey);
        const packed = this.engine.autoPackGrid(
          specs.map((s, idx) => ({ id: `seed_${idx}`, x: 0, y: idx, w: s.w, h: s.h, spec: s })),
          body.columnsCount
        );
        for (const item of packed) {
          conn.run(
            `INSERT INTO dashboard_widgets_v2 (
               id, workspace_id, user_id, widget_type, title, grid_x, grid_y,
               grid_w, grid_h, config_json, is_pinned, is_visible, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', 0, 1, ?, ?)`,
            [
              generateSortableId('flg'),
              id,
              principal.userId,
              item.spec.widgetType,
              item.spec.title,
              item.x,
              item.y,
              item.w,
              item.h,
              now,
              now,
            ]
          );
        }
      }
    });

    return this.getHydratedWorkspace(principal, id);
  }

  activateWorkspace(principal: AuthPrincipal, workspaceId: string) {
    this.getOwnedWorkspaceOrThrow(principal.userId, workspaceId);
    const now = nowIso();
    this.db.withTransaction((conn) => {
      conn.run(`UPDATE dashboard_workspaces_v2 SET is_default = 0 WHERE user_id = ?`, [principal.userId]);
      conn.run(
        `UPDATE dashboard_workspaces_v2 SET is_default = 1, updated_at = ? WHERE id = ? AND user_id = ?`,
        [now, workspaceId, principal.userId]
      );
    });
    return this.getHydratedWorkspace(principal, workspaceId);
  }

  getHydratedWorkspace(principal: AuthPrincipal, workspaceId?: string) {
    const resolvedId = workspaceId ?? this.ensureDefaultWorkspace(principal.userId);
    const workspace = this.getOwnedWorkspaceOrThrow(principal.userId, resolvedId);
    const widgets = this.db.all<WidgetRow>(
      `SELECT * FROM dashboard_widgets_v2 WHERE workspace_id = ? ORDER BY grid_y ASC, grid_x ASC`,
      [workspace.id]
    );
    const pins = this.db.all<PinnedItemRow>(
      `SELECT * FROM dashboard_pinned_items_v2 WHERE user_id = ? ORDER BY sort_order ASC, created_at DESC`,
      [principal.userId]
    );
    const actions = this.db.all<ActionFeedRow>(
      `SELECT * FROM dashboard_action_feed_v2 WHERE user_id = ? AND status = 'open' ORDER BY urgency_score DESC, created_at DESC LIMIT 12`,
      [principal.userId]
    );
    const liveData = this.hydrateWidgetSignals(principal.userId);

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        templateKey: workspace.template_key,
        columnsCount: workspace.columns_count,
        refreshIntervalSec: workspace.refresh_interval_sec,
        density: workspace.density,
        isDefault: workspace.is_default === 1,
        updatedAt: workspace.updated_at,
      },
      widgets: widgets.map((w) => ({
        id: w.id,
        widgetType: w.widget_type,
        title: w.title,
        gridX: w.grid_x,
        gridY: w.grid_y,
        gridW: w.grid_w,
        gridH: w.grid_h,
        config: JSON.parse(w.config_json) as Record<string, unknown>,
        isPinned: w.is_pinned === 1,
        isVisible: w.is_visible === 1,
      })),
      pinnedItems: pins,
      actionFeed: actions,
      liveData,
    };
  }

  addWidget(principal: AuthPrincipal, workspaceId: string, body: AddWidgetBody) {
    const workspace = this.getOwnedWorkspaceOrThrow(principal.userId, workspaceId);
    const existing = this.db.all<WidgetRow>(
      `SELECT * FROM dashboard_widgets_v2 WHERE workspace_id = ?`,
      [workspaceId]
    );
    const pos = this.engine.resolveSingleInsert(
      existing,
      { x: body.gridX, y: body.gridY, w: body.gridW, h: body.gridH },
      workspace.columns_count
    );
    const id = generateSortableId('flg');
    const now = nowIso();
    const title = sanitizePlainTextField(
      body.title ?? body.widgetType.replace(/_/g, ' '),
      80
    );

    this.db.run(
      `INSERT INTO dashboard_widgets_v2 (
         id, workspace_id, user_id, widget_type, title, grid_x, grid_y,
         grid_w, grid_h, config_json, is_pinned, is_visible, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        workspaceId,
        principal.userId,
        body.widgetType,
        title,
        pos.x,
        pos.y,
        pos.w,
        pos.h,
        JSON.stringify(body.config),
        body.isPinned ? 1 : 0,
        now,
        now,
      ]
    );

    return this.db.get<WidgetRow>(`SELECT * FROM dashboard_widgets_v2 WHERE id = ?`, [id]);
  }

  updateWidget(principal: AuthPrincipal, workspaceId: string, widgetId: string, body: UpdateWidgetBody) {
    this.getOwnedWorkspaceOrThrow(principal.userId, workspaceId);
    const existing = this.db.get<WidgetRow>(
      `SELECT * FROM dashboard_widgets_v2 WHERE id = ? AND workspace_id = ?`,
      [widgetId, workspaceId]
    );
    if (!existing) {
      throw new NotFoundError('Dashboard widget', widgetId);
    }

    const now = nowIso();
    this.db.run(
      `UPDATE dashboard_widgets_v2
       SET title = ?, grid_x = ?, grid_y = ?, grid_w = ?, grid_h = ?,
           config_json = ?, is_pinned = ?, is_visible = ?, updated_at = ?
       WHERE id = ? AND workspace_id = ?`,
      [
        body.title !== undefined ? sanitizePlainTextField(body.title, 80) : existing.title,
        body.gridX ?? existing.grid_x,
        body.gridY ?? existing.grid_y,
        body.gridW ?? existing.grid_w,
        body.gridH ?? existing.grid_h,
        body.config ? JSON.stringify(body.config) : existing.config_json,
        body.isPinned !== undefined ? (body.isPinned ? 1 : 0) : existing.is_pinned,
        body.isVisible !== undefined ? (body.isVisible ? 1 : 0) : existing.is_visible,
        now,
        widgetId,
        workspaceId,
      ]
    );

    return this.db.get<WidgetRow>(`SELECT * FROM dashboard_widgets_v2 WHERE id = ?`, [widgetId]);
  }

  deleteWidget(principal: AuthPrincipal, workspaceId: string, widgetId: string): { deleted: boolean } {
    this.getOwnedWorkspaceOrThrow(principal.userId, workspaceId);
    const res = this.db.run(
      `DELETE FROM dashboard_widgets_v2 WHERE id = ? AND workspace_id = ?`,
      [widgetId, workspaceId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError('Dashboard widget', widgetId);
    }
    return { deleted: true };
  }

  batchRepackLayout(principal: AuthPrincipal, workspaceId: string, body: BatchLayoutBody) {
    const workspace = this.getOwnedWorkspaceOrThrow(principal.userId, workspaceId);
    const inputPlacements = body.widgets.map((w) => ({
      id: w.id,
      x: w.gridX,
      y: w.gridY,
      w: w.gridW,
      h: w.gridH,
    }));
    const finalPlacements = body.autoPack
      ? this.engine.autoPackGrid(inputPlacements, workspace.columns_count)
      : inputPlacements;

    const now = nowIso();
    this.db.withTransaction((conn) => {
      for (const p of finalPlacements) {
        conn.run(
          `UPDATE dashboard_widgets_v2
           SET grid_x = ?, grid_y = ?, grid_w = ?, grid_h = ?, updated_at = ?
           WHERE id = ? AND workspace_id = ?`,
          [p.x, p.y, p.w, p.h, now, p.id, workspaceId]
        );
      }
    });

    return this.getHydratedWorkspace(principal, workspaceId);
  }

  pinItem(principal: AuthPrincipal, body: CreatePinBody) {
    const id = generateSortableId('flg');
    const now = nowIso();
    this.db.run(
      `INSERT INTO dashboard_pinned_items_v2 (
         id, user_id, entity_type, entity_id, label, subtitle, target_route, sort_order, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
       ON CONFLICT(user_id, entity_type, entity_id) DO UPDATE SET
         label = excluded.label,
         subtitle = excluded.subtitle,
         target_route = excluded.target_route`,
      [
        id,
        principal.userId,
        body.entityType,
        body.entityId,
        sanitizePlainTextField(body.label, 100),
        sanitizePlainTextField(body.subtitle, 140),
        sanitizePlainTextField(body.targetRoute, 160),
        now,
      ]
    );
    return this.db.all<PinnedItemRow>(
      `SELECT * FROM dashboard_pinned_items_v2 WHERE user_id = ? ORDER BY sort_order ASC, created_at DESC`,
      [principal.userId]
    );
  }

  unpinItem(principal: AuthPrincipal, pinId: string): { deleted: boolean } {
    const res = this.db.run(
      `DELETE FROM dashboard_pinned_items_v2 WHERE id = ? AND user_id = ?`,
      [pinId, principal.userId]
    );
    if (Number(res.changes) === 0) {
      throw new NotFoundError('Pinned item', pinId);
    }
    return { deleted: true };
  }

  createActionItem(principal: AuthPrincipal, body: CreateActionBody) {
    const id = generateSortableId('rem');
    const now = nowIso();
    const urgency = this.engine.computeActionUrgency(body.category, body.dueAt ?? null);
    this.db.run(
      `INSERT INTO dashboard_action_feed_v2 (
         id, user_id, category, title, description, urgency_score,
         due_at, action_route, status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      [
        id,
        principal.userId,
        body.category,
        sanitizePlainTextField(body.title, 140),
        sanitizePlainTextField(body.description, 500),
        urgency,
        body.dueAt ?? null,
        sanitizePlainTextField(body.actionRoute, 160),
        now,
        now,
      ]
    );
    return this.db.get<ActionFeedRow>(`SELECT * FROM dashboard_action_feed_v2 WHERE id = ?`, [id]);
  }

  updateActionStatus(principal: AuthPrincipal, actionId: string, body: UpdateActionStatusBody) {
    const existing = this.db.get<ActionFeedRow>(
      `SELECT * FROM dashboard_action_feed_v2 WHERE id = ? AND user_id = ?`,
      [actionId, principal.userId]
    );
    if (!existing) {
      throw new NotFoundError('Dashboard action item', actionId);
    }
    const now = nowIso();
    this.db.run(
      `UPDATE dashboard_action_feed_v2 SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [body.status, now, actionId, principal.userId]
    );
    return { id: actionId, status: body.status, updatedAt: now };
  }

  recordTelemetry(principal: AuthPrincipal, body: TelemetryEventBody) {
    const id = generateSortableId('evt');
    const now = nowIso();
    this.db.run(
      `INSERT INTO dashboard_telemetry_events_v2 (
         id, user_id, workspace_id, widget_id, widget_type, event_type, render_ms, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        principal.userId,
        body.workspaceId ?? null,
        body.widgetId ?? null,
        body.widgetType,
        body.eventType,
        body.renderMs,
        now,
      ]
    );
    return { recorded: true, id };
  }

  getEngagementStats(principal: AuthPrincipal) {
    return this.db.all<Record<string, unknown>>(
      `SELECT * FROM v_widget_engagement_stats_v2 WHERE user_id = ? ORDER BY total_events DESC`,
      [principal.userId]
    );
  }

  cloneWorkspace(principal: AuthPrincipal, sourceWorkspaceId: string, newName: string) {
    const source = this.getOwnedWorkspaceOrThrow(principal.userId, sourceWorkspaceId);
    const sourceWidgets = this.db.all<WidgetRow>(
      `SELECT * FROM dashboard_widgets_v2 WHERE workspace_id = ? ORDER BY grid_y ASC, grid_x ASC`,
      [sourceWorkspaceId]
    );
    const newId = generateSortableId('prf');
    const now = nowIso();
    const cleanName = sanitizePlainTextField(newName, 80);

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO dashboard_workspaces_v2 (
           id, user_id, name, template_key, columns_count, refresh_interval_sec,
           density, is_default, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          newId,
          principal.userId,
          cleanName,
          source.template_key,
          source.columns_count,
          source.refresh_interval_sec,
          source.density,
          now,
          now,
        ]
      );
      for (const w of sourceWidgets) {
        conn.run(
          `INSERT INTO dashboard_widgets_v2 (
             id, workspace_id, user_id, widget_type, title, grid_x, grid_y,
             grid_w, grid_h, config_json, is_pinned, is_visible, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            generateSortableId('flg'),
            newId,
            principal.userId,
            w.widget_type,
            w.title,
            w.grid_x,
            w.grid_y,
            w.grid_w,
            w.grid_h,
            w.config_json,
            w.is_pinned,
            w.is_visible,
            now,
            now,
          ]
        );
      }
    });

    return this.getHydratedWorkspace(principal, newId);
  }

  getResponsiveBreakpointLayout(
    principal: AuthPrincipal,
    workspaceId: string,
    breakpoint: 'desktop_12' | 'tablet_6' | 'mobile_4'
  ) {
    this.getOwnedWorkspaceOrThrow(principal.userId, workspaceId);
    const widgets = this.db.all<WidgetRow>(
      `SELECT * FROM dashboard_widgets_v2 WHERE workspace_id = ? AND is_visible = 1`,
      [workspaceId]
    );
    return this.engine.adaptToBreakpoint(widgets, breakpoint);
  }

  getSmartRecommendations(principal: AuthPrincipal, workspaceId: string) {
    this.getOwnedWorkspaceOrThrow(principal.userId, workspaceId);
    const widgets = this.db.all<WidgetRow>(
      `SELECT * FROM dashboard_widgets_v2 WHERE workspace_id = ? AND is_visible = 1`,
      [workspaceId]
    );
    const signals = this.hydrateWidgetSignals(principal.userId);
    const actionsRow = this.db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM dashboard_action_feed_v2 WHERE user_id = ? AND status = 'open'`,
      [principal.userId]
    );
    return this.engine.recommendWidgets({
      activeWidgetTypes: widgets.map((w) => w.widget_type),
      upcomingInterviewsCount: signals.upcomingInterviews.length,
      openActionsCount: actionsRow?.cnt ?? 0,
      totalXp: signals.totalXp,
    });
  }

  private ensureDefaultWorkspace(userId: string): string {
    const existing = this.db.get<WorkspaceRow>(
      `SELECT * FROM dashboard_workspaces_v2 WHERE user_id = ? ORDER BY is_default DESC, created_at ASC LIMIT 1`,
      [userId]
    );
    if (existing) return existing.id;

    const id = generateSortableId('prf');
    const now = nowIso();
    const specs = this.engine.getTemplateWidgets('active_job_seeker');
    const packed = this.engine.autoPackGrid(
      specs.map((s, idx) => ({ id: `seed_${idx}`, x: 0, y: idx, w: s.w, h: s.h, spec: s })),
      12
    );

    this.db.withTransaction((conn) => {
      conn.run(
        `INSERT INTO dashboard_workspaces_v2 (
           id, user_id, name, template_key, columns_count, refresh_interval_sec,
           density, is_default, created_at, updated_at
         ) VALUES (?, ?, 'Primary Command Cockpit', 'active_job_seeker', 12, 300, 'comfortable', 1, ?, ?)`,
        [id, userId, now, now]
      );
      for (const item of packed) {
        conn.run(
          `INSERT INTO dashboard_widgets_v2 (
             id, workspace_id, user_id, widget_type, title, grid_x, grid_y,
             grid_w, grid_h, config_json, is_pinned, is_visible, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', 0, 1, ?, ?)`,
          [
            generateSortableId('flg'),
            id,
            userId,
            item.spec.widgetType,
            item.spec.title,
            item.x,
            item.y,
            item.w,
            item.h,
            now,
            now,
          ]
        );
      }
    });
    return id;
  }

  private hydrateWidgetSignals(userId: string) {
    const appStages = this.db.all<{ stage: string; cnt: number }>(
      `SELECT stage, COUNT(*) AS cnt FROM applications WHERE user_id = ? GROUP BY stage`,
      [userId]
    );
    const xpRow = this.db.get<{ total_xp: number | null; sessions: number }>(
      `SELECT SUM(xp_points) AS total_xp, COUNT(*) AS sessions FROM career_xp_events WHERE user_id = ?`,
      [userId]
    );
    const upcomingInterviews = this.db.all<Record<string, unknown>>(
      `SELECT id, company_name, round_name, scheduled_at, status FROM interviews
       WHERE user_id = ? AND status IN ('scheduled', 'rescheduled')
       ORDER BY scheduled_at ASC LIMIT 5`,
      [userId]
    );

    return {
      pipelineStages: appStages,
      totalXp: xpRow?.total_xp ?? 0,
      xpSessions: xpRow?.sessions ?? 0,
      upcomingInterviews,
    };
  }

  private getOwnedWorkspaceOrThrow(userId: string, workspaceId: string): WorkspaceRow {
    const row = this.db.get<WorkspaceRow>(
      `SELECT * FROM dashboard_workspaces_v2 WHERE id = ? AND user_id = ?`,
      [workspaceId, userId]
    );
    if (!row) {
      throw new NotFoundError('Dashboard workspace', workspaceId);
    }
    return row;
  }
}
