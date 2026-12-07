import type {
  CategoryMatrixRow,
  ChannelDispatchDecision,
  ChannelEndpointRow,
  DeliveryAuditRow,
  DeliveryMode,
  DispatchSimulationInput,
  DispatchSimulationResult,
  EscalationPolicyRow,
  EscalationStep,
  NotificationChannelType,
  NotificationPriority,
  QuietScheduleRow,
  RoutingRuleRow,
} from './notification-prefs.types.js';

const PRIORITY_RANK: Record<NotificationPriority, number> = {
  low: 1,
  normal: 2,
  high: 3,
  urgent: 4,
};

const CHANNEL_CHAR_LIMITS: Record<NotificationChannelType, number> = {
  in_app: 2000,
  email: 32000,
  sms: 306,
  slack: 4000,
  discord: 2000,
  webhook: 16000,
  mobile_push: 240,
};

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hhmmToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export function getLocalDayAndMinute(isoTimestamp: string, timezone: string): { dayOfWeek: number; minuteOfDay: number } {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) {
    return { dayOfWeek: 1, minuteOfDay: 720 };
  }
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(dt);
    const wk = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
    const hr = Number(parts.find((p) => p.type === 'hour')?.value ?? '12') % 24;
    const min = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      dayOfWeek: dayMap[wk] ?? dt.getUTCDay(),
      minuteOfDay: hr * 60 + min,
    };
  } catch {
    return {
      dayOfWeek: dt.getUTCDay(),
      minuteOfDay: dt.getUTCHours() * 60 + dt.getUTCMinutes(),
    };
  }
}

export function isTimestampInsideQuietSchedule(isoTimestamp: string, schedule: QuietScheduleRow): boolean {
  if (!schedule.enabled) return false;
  const days = parseJsonSafe<number[]>(schedule.days_of_week_json, [0, 1, 2, 3, 4, 5, 6]);
  const { dayOfWeek, minuteOfDay } = getLocalDayAndMinute(isoTimestamp, schedule.timezone);
  if (!days.includes(dayOfWeek)) return false;

  const start = hhmmToMinutes(schedule.start_hhmm);
  const end = hhmmToMinutes(schedule.end_hhmm);
  if (start === end) return false;
  if (start < end) {
    return minuteOfDay >= start && minuteOfDay < end;
  }
  return minuteOfDay >= start || minuteOfDay < end;
}

export function wildcardMatch(pattern: string, target: string): boolean {
  if (pattern === '*') return true;
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(target);
}

export function formatChannelPreview(
  channelType: NotificationChannelType,
  title: string,
  body: string,
  priority: NotificationPriority,
  tagLabel?: string | null
): string {
  const limit = CHANNEL_CHAR_LIMITS[channelType];
  const prefix = tagLabel ? `[${tagLabel}] ` : '';
  if (channelType === 'slack' || channelType === 'discord') {
    const text = `*[${priority.toUpperCase()}]* ${prefix}${title}\n> ${body}`;
    return text.slice(0, limit);
  }
  if (channelType === 'sms' || channelType === 'mobile_push') {
    const text = `${prefix}${title}: ${body}`;
    return text.length > limit ? `${text.slice(0, limit - 3)}...` : text;
  }
  if (channelType === 'webhook') {
    return JSON.stringify({ event: 'notification.dispatch', priority, tag: tagLabel ?? null, title, body }).slice(
      0,
      limit
    );
  }
  const combined = `${prefix}${title} — ${body}`;
  return combined.slice(0, limit);
}

export function evaluateDispatchSimulation(params: {
  input: DispatchSimulationInput;
  endpoints: readonly ChannelEndpointRow[];
  matrix: readonly CategoryMatrixRow[];
  quietSchedules: readonly QuietScheduleRow[];
  routingRules: readonly RoutingRuleRow[];
  escalationPolicies: readonly EscalationPolicyRow[];
}): DispatchSimulationResult {
  const { input, endpoints, matrix, quietSchedules, routingRules, escalationPolicies } = params;
  const categoryRow = matrix.find((m) => m.category_key === input.categoryKey);
  const priorityRank = PRIORITY_RANK[input.priority];

  const sortedRules = [...routingRules]
    .filter((r) => r.enabled === 1)
    .sort((a, b) => a.priority_order - b.priority_order);

  const matchedRule = sortedRules.find((rule) => {
    if (!wildcardMatch(rule.match_category_pattern, input.categoryKey)) return false;
    if (priorityRank < PRIORITY_RANK[rule.match_min_priority]) return false;
    if (rule.match_keyword.trim().length > 0) {
      const hay = `${input.title} ${input.body}`.toLowerCase();
      if (!hay.includes(rule.match_keyword.trim().toLowerCase())) return false;
    }
    return true;
  });

  const activeQuiet = quietSchedules.find((s) => isTimestampInsideQuietSchedule(input.simulatedIsoTimestamp, s));
  const escalation = escalationPolicies.find(
    (p) =>
      p.enabled === 1 &&
      wildcardMatch(p.trigger_category, input.categoryKey) &&
      priorityRank >= PRIORITY_RANK[p.min_priority]
  );

  let effectiveMode: DeliveryMode = categoryRow?.delivery_mode ?? 'realtime';
  if (matchedRule?.override_mode === 'force_realtime') effectiveMode = 'realtime';
  if (matchedRule?.override_mode === 'force_digest') effectiveMode = 'digest_daily';
  if (matchedRule?.override_mode === 'suppress') effectiveMode = 'muted';

  const targetChannels = new Set<NotificationChannelType>();
  if (matchedRule) {
    const ruleChannels = parseJsonSafe<NotificationChannelType[]>(matchedRule.target_channel_types_json, ['in_app']);
    for (const ch of ruleChannels) targetChannels.add(ch);
  } else if (categoryRow) {
    if (categoryRow.in_app_enabled) targetChannels.add('in_app');
    if (categoryRow.email_enabled) targetChannels.add('email');
    if (categoryRow.sms_enabled) targetChannels.add('sms');
    if (categoryRow.slack_enabled) targetChannels.add('slack');
    if (categoryRow.push_enabled) targetChannels.add('mobile_push');
    if (categoryRow.webhook_enabled) targetChannels.add('webhook');
  } else {
    targetChannels.add('in_app');
    targetChannels.add('email');
  }

  const decisions: ChannelDispatchDecision[] = [];
  for (const channelType of targetChannels) {
    const endpoint = endpoints.find((e) => e.channel_type === channelType && e.enabled === 1) ?? null;
    const endpointLabel = endpoint?.label ?? `Default ${channelType}`;
    const preview = formatChannelPreview(channelType, input.title, input.body, input.priority, matchedRule?.tag_label);

    if (effectiveMode === 'muted') {
      decisions.push({
        channelType,
        endpointId: endpoint?.id ?? null,
        endpointLabel,
        decision: 'suppressed',
        reason: matchedRule?.override_mode === 'suppress' ? `Suppressed by rule "${matchedRule.rule_name}"` : 'Category muted by user',
        formattedPreview: preview,
      });
      continue;
    }

    if (categoryRow && priorityRank < PRIORITY_RANK[categoryRow.min_priority]) {
      decisions.push({
        channelType,
        endpointId: endpoint?.id ?? null,
        endpointLabel,
        decision: 'suppressed',
        reason: `Priority "${input.priority}" below category floor "${categoryRow.min_priority}"`,
        formattedPreview: preview,
      });
      continue;
    }

    const hourlyCap = endpoint?.max_per_hour ?? 30;
    if ((input.recentHourlyCount ?? 0) >= hourlyCap) {
      decisions.push({
        channelType,
        endpointId: endpoint?.id ?? null,
        endpointLabel,
        decision: 'rate_limited',
        reason: `Hourly channel cap (${hourlyCap}/hr) reached`,
        formattedPreview: preview,
      });
      continue;
    }

    if (activeQuiet) {
      const canBypass =
        (categoryRow?.bypass_quiet_hours === 1) ||
        (activeQuiet.allow_urgent_bypass === 1 && input.priority === 'urgent');
      if (!canBypass) {
        const decision =
          activeQuiet.hold_strategy === 'roll_into_digest'
            ? 'batched_digest'
            : activeQuiet.hold_strategy === 'drop_low_priority' && input.priority === 'low'
              ? 'suppressed'
              : 'queued_quiet_hours';
        decisions.push({
          channelType,
          endpointId: endpoint?.id ?? null,
          endpointLabel,
          decision,
          reason: `Quiet schedule "${activeQuiet.name}" active (${activeQuiet.start_hhmm}-${activeQuiet.end_hhmm} ${activeQuiet.timezone})`,
          formattedPreview: preview,
        });
        continue;
      }
    }

    if (effectiveMode.startsWith('digest_')) {
      decisions.push({
        channelType,
        endpointId: endpoint?.id ?? null,
        endpointLabel,
        decision: 'batched_digest',
        reason: `Routed to ${effectiveMode.replace('_', ' ')} batch`,
        formattedPreview: preview,
      });
      continue;
    }

    decisions.push({
      channelType,
      endpointId: endpoint?.id ?? null,
      endpointLabel,
      decision: 'delivered',
      reason: matchedRule ? `Immediate dispatch via rule "${matchedRule.rule_name}"` : 'Immediate dispatch permitted',
      formattedPreview: preview,
    });
  }

  let escalationSummary: string | null = null;
  if (escalation) {
    const steps = parseJsonSafe<EscalationStep[]>(escalation.steps_json, []);
    escalationSummary = `${escalation.name} (${steps.length} steps, ${escalation.ack_timeout_minutes}m ack SLA)`;
  }

  return {
    categoryKey: input.categoryKey,
    priority: input.priority,
    matchedRuleName: matchedRule?.rule_name ?? null,
    activeQuietSchedule: activeQuiet?.name ?? null,
    escalationPolicyApplied: escalationSummary,
    decisions,
  };
}

export function summarizeDeliveryTelemetry(rows: readonly DeliveryAuditRow[]): {
  totalAttempts: number;
  deliveredRatePct: number;
  suppressedCount: number;
  quietQueuedCount: number;
  avgLatencyMs: number;
} {
  if (rows.length === 0) {
    return {
      totalAttempts: 0,
      deliveredRatePct: 100,
      suppressedCount: 0,
      quietQueuedCount: 0,
      avgLatencyMs: 0,
    };
  }
  let delivered = 0;
  let suppressed = 0;
  let quietQueued = 0;
  let latencySum = 0;
  for (const r of rows) {
    if (r.decision === 'delivered') delivered += 1;
    if (r.decision === 'suppressed') suppressed += 1;
    if (r.decision === 'queued_quiet_hours') quietQueued += 1;
    latencySum += r.latency_ms;
  }
  return {
    totalAttempts: rows.length,
    deliveredRatePct: Number(((delivered / rows.length) * 100).toFixed(2)),
    suppressedCount: suppressed,
    quietQueuedCount: quietQueued,
    avgLatencyMs: Number((latencySum / rows.length).toFixed(1)),
  };
}

export function serializePreferenceBundleToCsv(matrix: readonly CategoryMatrixRow[]): string {
  const lines = [
    'category_key,category_group,delivery_mode,min_priority,bypass_quiet_hours,in_app,email,sms,slack,push,webhook',
  ];
  for (const m of matrix) {
    lines.push(
      [
        m.category_key,
        m.category_group,
        m.delivery_mode,
        m.min_priority,
        m.bypass_quiet_hours,
        m.in_app_enabled,
        m.email_enabled,
        m.sms_enabled,
        m.slack_enabled,
        m.push_enabled,
        m.webhook_enabled,
      ].join(',')
    );
  }
  return lines.join('\n');
}
