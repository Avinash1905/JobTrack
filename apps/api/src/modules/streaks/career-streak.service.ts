import { generateSortableId } from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';

export type CareerActivityType =
  | 'application_sent'
  | 'mock_interview'
  | 'skill_module'
  | 'resume_tailored'
  | 'star_story_added'
  | 'outreach_sent';

const DEFAULT_XP_WEIGHTS: Record<CareerActivityType, number> = {
  application_sent: 25,
  mock_interview: 60,
  skill_module: 40,
  resume_tailored: 30,
  star_story_added: 35,
  outreach_sent: 20,
};

export interface StreakSummary {
  totalXp: number;
  level: number;
  currentStreakDays: number;
  longestStreakDays: number;
  distinctActiveDays: number;
}

export class CareerStreakService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  logActivity(
    principal: AuthPrincipal,
    activityType: CareerActivityType,
    activityDateIso: string,
    referenceId?: string,
  ): { id: string; xpPoints: number } {
    const id = generateSortableId('evt');
    const xpPoints = DEFAULT_XP_WEIGHTS[activityType];
    const normalizedDay = activityDateIso.slice(0, 10);

    this.db.run(
      `INSERT INTO career_xp_events (id, user_id, activity_type, xp_points, activity_date, reference_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [id, principal.userId, activityType, xpPoints, normalizedDay, referenceId ?? null, new Date().toISOString()],
    );

    return { id, xpPoints };
  }

  computeStreaks(userId: string, referenceToday = new Date().toISOString().slice(0, 10)): StreakSummary {
    const totals = this.db.get<{ total_xp: number }>(
      `SELECT COALESCE(SUM(xp_points), 0) AS total_xp FROM career_xp_events WHERE user_id = ?;`,
      [userId],
    );
    const dayRows = this.db.all<{ activity_date: string } & Record<string, SqlParam>>(
      `SELECT DISTINCT activity_date FROM career_xp_events WHERE user_id = ? ORDER BY activity_date ASC;`,
      [userId],
    );

    const totalXp = Number(totals?.total_xp ?? 0);
    const level = Math.max(1, Math.floor(Math.sqrt(totalXp / 100)) + 1);
    const days = dayRows.map((r) => r.activity_date);
    if (days.length === 0) {
      return { totalXp, level, currentStreakDays: 0, longestStreakDays: 0, distinctActiveDays: 0 };
    }

    const dayMsList = days.map((d) => Date.parse(`${d}T00:00:00Z`));
    let longest = 1;
    let run = 1;
    for (let i = 1; i < dayMsList.length; i++) {
      const diffDays = Math.round((dayMsList[i]! - dayMsList[i - 1]!) / 86_400_000);
      if (diffDays === 1) {
        run += 1;
        if (run > longest) longest = run;
      } else if (diffDays > 1) {
        run = 1;
      }
    }

    const todayMs = Date.parse(`${referenceToday.slice(0, 10)}T00:00:00Z`);
    const lastMs = dayMsList[dayMsList.length - 1]!;
    const gapFromToday = Math.round((todayMs - lastMs) / 86_400_000);
    const currentStreakDays = gapFromToday <= 1 && gapFromToday >= 0 ? run : 0;

    return {
      totalXp,
      level,
      currentStreakDays,
      longestStreakDays: longest,
      distinctActiveDays: days.length,
    };
  }
}
