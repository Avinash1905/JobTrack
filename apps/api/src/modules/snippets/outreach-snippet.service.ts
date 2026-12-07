import { AuthorizationError, generateSortableId } from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';
import { sanitizePlainTextField } from '../../security/xss-sanitizer.js';

export type SnippetCategory =
  | 'referral_ask'
  | 'recruiter_ping'
  | 'post_interview_thanks'
  | 'offer_negotiation'
  | 'networking';

export interface OutreachSnippetRecord {
  id: string;
  userId: string | null;
  category: SnippetCategory;
  title: string;
  subjectTemplate: string;
  bodyTemplate: string;
  usageCount: number;
  isSystemDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

type SnippetRow = {
  id: string;
  user_id: string | null;
  category: SnippetCategory;
  title: string;
  subject_template: string;
  body_template: string;
  usage_count: number;
  is_system_default: number;
  created_at: string;
  updated_at: string;
} & Record<string, SqlParam>;

export const DEFAULT_SYSTEM_SNIPPETS: ReadonlyArray<{
  category: SnippetCategory;
  title: string;
  subjectTemplate: string;
  bodyTemplate: string;
}> = [
  {
    category: 'referral_ask',
    title: 'Warm Alumni Referral Request',
    subjectTemplate: 'Quick question regarding {{roleTitle}} at {{companyName}}',
    bodyTemplate:
      'Hi {{recipientName}}, I noticed the {{roleTitle}} opening on the {{teamName}} team at {{companyName}}. Having shipped {{keyAchievement}}, I would appreciate a brief referral conversation if you have 10 minutes this week.',
  },
  {
    category: 'post_interview_thanks',
    title: 'Post-Loop Technical Thank You',
    subjectTemplate: 'Thank you — {{roleTitle}} conversation today',
    bodyTemplate:
      'Hi {{recipientName}}, thank you for walking through {{topicDiscussed}} during our {{roundName}} session. Our discussion around {{companyName}} reliability goals reinforced my excitement to contribute.',
  },
];

export class OutreachSnippetService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  createSnippet(
    principal: AuthPrincipal,
    input: { category: SnippetCategory; title: string; subjectTemplate: string; bodyTemplate: string },
  ): OutreachSnippetRecord {
    const id = generateSortableId('nte');
    const now = new Date().toISOString();
    this.db.run(
      `INSERT INTO outreach_snippets (id, user_id, category, title, subject_template, body_template, usage_count, is_system_default, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?);`,
      [
        id,
        principal.userId,
        input.category,
        sanitizePlainTextField(input.title, 120),
        sanitizePlainTextField(input.subjectTemplate, 240),
        sanitizePlainTextField(input.bodyTemplate, 4000),
        now,
        now,
      ],
    );
    return this.getById(id)!;
  }

  getById(id: string): OutreachSnippetRecord | null {
    const row = this.db.get<SnippetRow>(`SELECT * FROM outreach_snippets WHERE id = ? LIMIT 1;`, [id]);
    if (!row) return null;
    return {
      id: row.id,
      userId: row.user_id,
      category: row.category,
      title: row.title,
      subjectTemplate: row.subject_template,
      bodyTemplate: row.body_template,
      usageCount: row.usage_count,
      isSystemDefault: row.is_system_default === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  listForUser(principal: AuthPrincipal): OutreachSnippetRecord[] {
    const rows = this.db.all<SnippetRow>(
      `SELECT * FROM outreach_snippets WHERE user_id = ? OR is_system_default = 1 ORDER BY usage_count DESC, updated_at DESC;`,
      [principal.userId],
    );
    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      category: row.category,
      title: row.title,
      subjectTemplate: row.subject_template,
      bodyTemplate: row.body_template,
      usageCount: row.usage_count,
      isSystemDefault: row.is_system_default === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  interpolateSnippet(
    principal: AuthPrincipal,
    snippetId: string,
    variables: Record<string, string>,
  ): { subject: string; body: string } {
    const snippet = this.getById(snippetId);
    if (!snippet) {
      throw new AuthorizationError('Snippet not found');
    }
    if (!snippet.isSystemDefault && snippet.userId !== principal.userId) {
      throw new AuthorizationError('Cannot access private snippet');
    }

    const replaceVars = (template: string): string =>
      template.replaceAll(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_m, key: string) => variables[key] ?? `[${key}]`);

    this.db.run(
      `UPDATE outreach_snippets SET usage_count = usage_count + 1, updated_at = ? WHERE id = ?;`,
      [new Date().toISOString(), snippetId],
    );

    return {
      subject: replaceVars(snippet.subjectTemplate),
      body: replaceVars(snippet.bodyTemplate),
    };
  }
}
