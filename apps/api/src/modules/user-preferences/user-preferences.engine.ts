import { ValidationError } from '@jobtrack/shared';
import type {
  AccessibilityProfileDto,
  NotificationCategory,
  NotificationPolicyDto,
  PrivacyConsentDto,
  SettingsBundleDto,
  UserSettingsProfileDto,
} from './user-preferences.types.js';

export interface NotificationDispatchDecision {
  category: NotificationCategory;
  shouldDeliverNow: boolean;
  reason: string;
  deferredUntilUtc: string | null;
  activeChannels: string[];
  suppressedByQuietHours: boolean;
  suppressedByPriority: boolean;
}

export interface AccessibilityReadabilityReport {
  effectiveFontPx: number;
  effectiveLineHeightPx: number;
  wcagTargetCompliance: 'AAA' | 'AA' | 'NeedsReview';
  motionSafetyScore: number;
  keyboardReadinessScore: number;
  recommendations: string[];
}

export interface SettingsDiffEntry {
  key: string;
  before: unknown;
  after: unknown;
  sensitivity: 'standard' | 'privacy' | 'security';
}

const PRIORITY_RANK: Record<string, number> = {
  all: 0,
  low: 0,
  normal: 1,
  high: 2,
  critical: 3,
};

const SENSITIVE_SECURITY_KEYS = new Set([
  'requireMfaForExports',
  'sessionTimeoutMinutes',
  'dataRetentionDays',
]);

const SENSITIVE_PRIVACY_KEYS = new Set([
  'salaryVisibility',
  'profileDiscoverability',
  'telemetryOptIn',
  'marketingOptIn',
  'aiCopilotEnabled',
  'aiAutoTailorMode',
]);

const LEGAL_BASIS_BY_CONSENT: Record<string, 'consent' | 'contract' | 'legitimate_interest'> = {
  essential_operations: 'contract',
  product_analytics: 'legitimate_interest',
  ai_resume_training: 'consent',
  recruiter_network_sharing: 'consent',
  benchmark_aggregation: 'consent',
  third_party_calendar_sync: 'consent',
  marketing_communications: 'consent',
};

const BUILTIN_PRESET_PAYLOADS: Record<
  string,
  {
    profilePatch: Record<string, unknown>;
    accessibilityPatch: Record<string, unknown>;
    cadenceOverride?: string;
  }
> = {
  focus_sprint: {
    profilePatch: {
      densityMode: 'compact',
      jobSearchStatus: 'actively_looking',
      aiCopilotEnabled: true,
      aiAutoTailorMode: 'proactive',
    },
    accessibilityPatch: {
      reducedMotion: true,
    },
    cadenceOverride: 'daily_digest',
  },
  privacy_lockdown: {
    profilePatch: {
      salaryVisibility: 'private',
      profileDiscoverability: 'hidden',
      sessionTimeoutMinutes: 60,
      requireMfaForExports: true,
      telemetryOptIn: false,
      marketingOptIn: false,
      aiAutoTailorMode: 'off',
    },
    accessibilityPatch: {},
  },
  accessibility_boost: {
    profilePatch: {
      themeMode: 'high_contrast',
      densityMode: 'spacious',
    },
    accessibilityPatch: {
      reducedMotion: true,
      highContrastBorders: true,
      fontScalePct: 115,
      focusRingThicknessPx: 4,
      keyboardNavOnly: true,
    },
  },
  active_hunt: {
    profilePatch: {
      jobSearchStatus: 'actively_looking',
      profileDiscoverability: 'verified_employers',
      salaryVisibility: 'recruiters_only',
      aiCopilotEnabled: true,
      aiAutoTailorMode: 'assist',
    },
    accessibilityPatch: {},
    cadenceOverride: 'immediate',
  },
  passive_mode: {
    profilePatch: {
      jobSearchStatus: 'open_to_offers',
      salaryVisibility: 'masked',
      profileDiscoverability: 'connections_only',
    },
    accessibilityPatch: {},
    cadenceOverride: 'weekly_digest',
  },
};

export class UserPreferencesEngine {
  validateTimezone(timezone: string): string {
    const trimmed = timezone.trim();
    if (!trimmed) {
      throw new ValidationError('Timezone must not be empty');
    }
    try {
      Intl.DateTimeFormat('en-US', { timeZone: trimmed });
      return trimmed;
    } catch {
      throw new ValidationError(`Unsupported IANA timezone '${trimmed}'`);
    }
  }

  validateLocale(locale: string): string {
    const trimmed = locale.trim();
    try {
      const canonical = Intl.getCanonicalLocales(trimmed);
      if (canonical.length === 0 || !canonical[0]) {
        throw new ValidationError(`Invalid locale '${trimmed}'`);
      }
      return canonical[0];
    } catch {
      throw new ValidationError(`Invalid BCP-47 locale '${trimmed}'`);
    }
  }

  maskDestination(channelType: string, rawDestination: string): string {
    const clean = rawDestination.trim();
    if (channelType === 'email_secondary' && clean.includes('@')) {
      const [localPart, domainPart] = clean.split('@');
      const safeLocal = localPart ?? '';
      const prefix = safeLocal.slice(0, 2);
      return `${prefix}***@${domainPart ?? '***'}`;
    }
    if (clean.startsWith('https://')) {
      const tail = clean.slice(-6);
      return `https://***...${tail}`;
    }
    if (clean.length <= 4) {
      return '****';
    }
    return `${clean.slice(0, 2)}***${clean.slice(-3)}`;
  }

  getLegalBasis(consentKey: string): 'consent' | 'contract' | 'legitimate_interest' {
    return LEGAL_BASIS_BY_CONSENT[consentKey] ?? 'consent';
  }

  getPresetPayload(presetType: string): {
    profilePatch: Record<string, unknown>;
    accessibilityPatch: Record<string, unknown>;
    cadenceOverride?: string;
  } | null {
    return BUILTIN_PRESET_PAYLOADS[presetType] ?? null;
  }

  computePosture(
    profile: UserSettingsProfileDto,
    accessibility: AccessibilityProfileDto,
    consents: readonly PrivacyConsentDto[]
  ): SettingsBundleDto['posture'] {
    const findings: SettingsBundleDto['posture']['findings'] = [];
    let privacyScore = 55;
    if (profile.salaryVisibility === 'private' || profile.salaryVisibility === 'masked') {
      privacyScore += 20;
    } else if (profile.salaryVisibility === 'recruiters_only') {
      privacyScore += 10;
    } else {
      findings.push({
        code: 'PUBLIC_SALARY',
        severity: 'warning',
        message: 'Salary target is publicly exposed on shared profile views.',
        remediation: 'Change salary visibility to masked or recruiters_only.',
      });
    }

    if (profile.profileDiscoverability === 'hidden' || profile.profileDiscoverability === 'connections_only') {
      privacyScore += 15;
    } else if (profile.profileDiscoverability === 'verified_employers') {
      privacyScore += 10;
    } else {
      findings.push({
        code: 'PUBLIC_DISCOVERABILITY',
        severity: 'info',
        message: 'Profile discoverability is open to all public search visitors.',
        remediation: 'Limit discoverability to verified_employers during confidential searches.',
      });
    }

    const aiConsent = consents.find((c) => c.consentKey === 'ai_resume_training');
    if (profile.aiCopilotEnabled && profile.aiAutoTailorMode === 'proactive' && aiConsent && !aiConsent.granted) {
      findings.push({
        code: 'PROACTIVE_AI_WITHOUT_TRAINING_CONSENT',
        severity: 'info',
        message: 'Proactive AI tailoring runs in stateless mode because personalization consent is disabled.',
        remediation: 'Enable ai_resume_training consent or keep AI mode on assist.',
      });
    }

    if (!profile.marketingOptIn) privacyScore += 5;
    if (!profile.telemetryOptIn) privacyScore += 5;
    if (profile.dataRetentionDays > 1095) {
      privacyScore -= 10;
      findings.push({
        code: 'EXTENDED_RETENTION',
        severity: 'info',
        message: `Archive retention window is ${profile.dataRetentionDays} days.`,
        remediation: 'Lower retention window to 365-730 days for data minimization.',
      });
    }

    let securityScore = 50;
    if (profile.requireMfaForExports) {
      securityScore += 25;
    } else {
      findings.push({
        code: 'MFA_EXPORTS_DISABLED',
        severity: 'critical',
        message: 'Step-up MFA verification is disabled for GDPR and CSV archive exports.',
        remediation: 'Enable requireMfaForExports in Security & Privacy settings.',
      });
    }

    if (profile.sessionTimeoutMinutes <= 120) {
      securityScore += 25;
    } else if (profile.sessionTimeoutMinutes <= 480) {
      securityScore += 15;
    } else {
      findings.push({
        code: 'HIGH_SESSION_TIMEOUT',
        severity: 'warning',
        message: `Session idle timeout is set to ${profile.sessionTimeoutMinutes} minutes.`,
        remediation: 'Reduce idle timeout to 480 minutes or lower.',
      });
    }

    let accessibilityScore = 65;
    if (accessibility.fontScalePct >= 100) accessibilityScore += 10;
    if (accessibility.focusRingThicknessPx >= 2) accessibilityScore += 10;
    if (accessibility.screenReaderHints) accessibilityScore += 10;
    if (accessibility.reducedMotion || accessibility.highContrastBorders) accessibilityScore += 5;
    if (profile.themeMode === 'high_contrast') accessibilityScore = Math.min(100, accessibilityScore + 5);

    const clampedPrivacy = Math.max(0, Math.min(100, privacyScore));
    const clampedSecurity = Math.max(0, Math.min(100, securityScore));
    const clampedA11y = Math.max(0, Math.min(100, accessibilityScore));
    const overallScore = Math.round(clampedPrivacy * 0.35 + clampedSecurity * 0.4 + clampedA11y * 0.25);
    const grade: 'A' | 'B' | 'C' | 'D' =
      overallScore >= 88 ? 'A' : overallScore >= 75 ? 'B' : overallScore >= 60 ? 'C' : 'D';

    return {
      overallScore,
      grade,
      privacyScore: clampedPrivacy,
      securityScore: clampedSecurity,
      accessibilityScore: clampedA11y,
      findings,
    };
  }

  evaluateReadability(accessibility: AccessibilityProfileDto, themeMode: string): AccessibilityReadabilityReport {
    const effectiveFontPx = Number(((16 * accessibility.fontScalePct) / 100).toFixed(1));
    const effectiveLineHeightPx = Number((effectiveFontPx * accessibility.lineHeightScale).toFixed(1));
    const recommendations: string[] = [];

    if (accessibility.fontScalePct < 100) {
      recommendations.push('Font scale below 100% may reduce legibility on dense tables.');
    }
    if (accessibility.lineHeightScale < 1.4) {
      recommendations.push('Increase line height to at least 1.45 for WCAG AA readability.');
    }
    if (accessibility.focusRingThicknessPx < 2) {
      recommendations.push('Focus ring below 2px can become invisible on high-DPI displays.');
    }
    if (!accessibility.screenReaderHints) {
      recommendations.push('Keep screen reader ARIA live hints enabled for keyboard accessibility.');
    }

    const motionSafetyScore = accessibility.reducedMotion ? 100 : 72;
    let keyboardReadinessScore = 60;
    if (accessibility.focusRingThicknessPx >= 2) keyboardReadinessScore += 20;
    if (accessibility.keyboardNavOnly) keyboardReadinessScore += 10;
    if (accessibility.stickyToolbars) keyboardReadinessScore += 10;

    let wcagTargetCompliance: 'AAA' | 'AA' | 'NeedsReview' = 'AA';
    if (
      (themeMode === 'high_contrast' || accessibility.highContrastBorders) &&
      accessibility.fontScalePct >= 100 &&
      accessibility.lineHeightScale >= 1.5 &&
      accessibility.focusRingThicknessPx >= 3
    ) {
      wcagTargetCompliance = 'AAA';
    } else if (accessibility.fontScalePct < 90 || accessibility.lineHeightScale < 1.3) {
      wcagTargetCompliance = 'NeedsReview';
    }

    return {
      effectiveFontPx,
      effectiveLineHeightPx,
      wcagTargetCompliance,
      motionSafetyScore,
      keyboardReadinessScore,
      recommendations,
    };
  }

  simulateNotificationDispatch(
    policy: NotificationPolicyDto,
    utcIso: string,
    eventPriority: 'low' | 'normal' | 'high' | 'critical'
  ): NotificationDispatchDecision {
    const activeChannels: string[] = [];
    if (policy.inAppEnabled) activeChannels.push('in_app');
    if (policy.emailEnabled) activeChannels.push('email');
    if (policy.pushEnabled) activeChannels.push('push');
    if (policy.slackWebhookEnabled) activeChannels.push('slack_webhook');
    if (policy.smsEnabled) activeChannels.push('sms');

    if (policy.cadence === 'muted' && policy.category !== 'security_alerts') {
      return {
        category: policy.category,
        shouldDeliverNow: false,
        reason: 'Category cadence is muted by user preference.',
        deferredUntilUtc: null,
        activeChannels,
        suppressedByQuietHours: false,
        suppressedByPriority: false,
      };
    }

    const eventRank = PRIORITY_RANK[eventPriority] ?? 1;
    const thresholdRank = PRIORITY_RANK[policy.priorityThreshold] ?? 1;
    if (eventRank < thresholdRank && policy.category !== 'security_alerts') {
      return {
        category: policy.category,
        shouldDeliverNow: false,
        reason: `Event priority '${eventPriority}' is below threshold '${policy.priorityThreshold}'.`,
        deferredUntilUtc: null,
        activeChannels,
        suppressedByQuietHours: false,
        suppressedByPriority: true,
      };
    }

    const date = new Date(utcIso);
    const minuteOfDay = date.getUTCHours() * 60 + date.getUTCMinutes();
    const inQuietHours =
      policy.quietHoursEnabled &&
      eventPriority !== 'critical' &&
      policy.category !== 'security_alerts' &&
      this.isMinuteWithinWindow(minuteOfDay, policy.quietHoursStartMin, policy.quietHoursEndMin);

    if (inQuietHours) {
      const nextDelivery = new Date(date.getTime());
      const endHour = Math.floor(policy.quietHoursEndMin / 60);
      const endMin = policy.quietHoursEndMin % 60;
      nextDelivery.setUTCHours(endHour, endMin, 0, 0);
      if (nextDelivery.getTime() <= date.getTime()) {
        nextDelivery.setUTCDate(nextDelivery.getUTCDate() + 1);
      }
      return {
        category: policy.category,
        shouldDeliverNow: false,
        reason: 'Deferred until quiet hours window ends.',
        deferredUntilUtc: nextDelivery.toISOString(),
        activeChannels,
        suppressedByQuietHours: true,
        suppressedByPriority: false,
      };
    }

    if (policy.cadence === 'daily_digest' || policy.cadence === 'weekly_digest' || policy.cadence === 'hourly_batch') {
      const nextBatch = new Date(date.getTime());
      if (policy.cadence === 'hourly_batch') {
        nextBatch.setUTCMinutes(0, 0, 0);
        nextBatch.setUTCHours(nextBatch.getUTCHours() + 1);
      } else {
        nextBatch.setUTCHours(policy.digestHourUtc, 0, 0, 0);
        if (nextBatch.getTime() <= date.getTime()) {
          nextBatch.setUTCDate(nextBatch.getUTCDate() + (policy.cadence === 'weekly_digest' ? 7 : 1));
        }
      }
      return {
        category: policy.category,
        shouldDeliverNow: false,
        reason: `Queued for ${policy.cadence} delivery window.`,
        deferredUntilUtc: nextBatch.toISOString(),
        activeChannels,
        suppressedByQuietHours: false,
        suppressedByPriority: false,
      };
    }

    return {
      category: policy.category,
      shouldDeliverNow: activeChannels.length > 0,
      reason:
        activeChannels.length > 0
          ? 'Immediate dispatch permitted across active channels.'
          : 'No delivery channels enabled for this category.',
      deferredUntilUtc: null,
      activeChannels,
      suppressedByQuietHours: false,
      suppressedByPriority: false,
    };
  }

  computeSettingsDiff(before: Record<string, unknown>, after: Record<string, unknown>): SettingsDiffEntry[] {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    const diffs: SettingsDiffEntry[] = [];
    for (const key of keys) {
      const prevVal = before[key];
      const nextVal = after[key];
      if (JSON.stringify(prevVal) === JSON.stringify(nextVal)) continue;
      const sensitivity: SettingsDiffEntry['sensitivity'] = SENSITIVE_SECURITY_KEYS.has(key)
        ? 'security'
        : SENSITIVE_PRIVACY_KEYS.has(key)
          ? 'privacy'
          : 'standard';
      diffs.push({
        key,
        before: prevVal,
        after: nextVal,
        sensitivity,
      });
    }
    return diffs;
  }

  private isMinuteWithinWindow(minute: number, startMin: number, endMin: number): boolean {
    if (startMin === endMin) return false;
    if (startMin < endMin) {
      return minute >= startMin && minute < endMin;
    }
    return minute >= startMin || minute < endMin;
  }
}
