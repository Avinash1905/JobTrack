import { createHash, randomBytes } from 'node:crypto';
import {
  AuthorizationError,
  ConflictError,
  generateSortableId,
  ValidationError,
} from '@jobtrack/shared';
import type { DatabaseConnection, SqlParam } from '../../db/connection.js';
import type { AuthPrincipal } from '../../http/context.js';

export type OrgMemberRole = 'owner' | 'admin' | 'recruiter' | 'placement_staff' | 'mentor' | 'member';

export interface OrganizationInviteRecord {
  id: string;
  organizationId: string;
  inviteeEmail: string;
  orgRole: Exclude<OrgMemberRole, 'owner'>;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expiresAt: string;
  createdAt: string;
}

type InviteRow = {
  id: string;
  organization_id: string;
  invitee_email: string;
  org_role: Exclude<OrgMemberRole, 'owner'>;
  status: OrganizationInviteRecord['status'];
  expires_at: string;
  created_at: string;
} & Record<string, SqlParam>;

function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export class OrgWorkspaceService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  createOrganization(
    principal: AuthPrincipal,
    input: { name: string; slug: string; type: 'company' | 'university' | 'agency' | 'platform'; domain?: string },
  ): { organizationId: string } {
    const now = new Date().toISOString();
    const orgId = generateSortableId('evt');
    const membershipId = generateSortableId('usr');

    this.db.withTransaction(() => {
      this.db.run(
        `INSERT INTO organizations (id, name, slug, type, domain, settings_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, '{}', ?, ?);`,
        [orgId, input.name.trim(), input.slug.trim().toLowerCase(), input.type, input.domain ?? null, now, now],
      );
      this.db.run(
        `INSERT INTO organization_memberships (id, organization_id, user_id, org_role, joined_at)
         VALUES (?, ?, ?, 'owner', ?);`,
        [membershipId, orgId, principal.userId, now],
      );
    });

    return { organizationId: orgId };
  }

  private assertOrgAdmin(organizationId: string, userId: string, globalRole: string): void {
    if (globalRole === 'admin') return;
    const row = this.db.get<{ org_role: string }>(
      `SELECT org_role FROM organization_memberships WHERE organization_id = ? AND user_id = ? LIMIT 1;`,
      [organizationId, userId],
    );
    if (!row || (row.org_role !== 'owner' && row.org_role !== 'admin')) {
      throw new AuthorizationError('Organization owner or admin permission required');
    }
  }

  issueInvitation(
    principal: AuthPrincipal,
    organizationId: string,
    inviteeEmail: string,
    orgRole: Exclude<OrgMemberRole, 'owner'> = 'member',
    ttlHours = 72,
  ): { invitation: OrganizationInviteRecord; rawInviteToken: string } {
    this.assertOrgAdmin(organizationId, principal.userId, principal.role);
    const normalizedEmail = inviteeEmail.trim().toLowerCase();

    const existingPending = this.db.get<{ id: string }>(
      `SELECT id FROM organization_invitations WHERE organization_id = ? AND invitee_email = ? AND status = 'pending' LIMIT 1;`,
      [organizationId, normalizedEmail],
    );
    if (existingPending) {
      throw new ConflictError('A pending invitation already exists for this email');
    }

    const rawInviteToken = `inv_${randomBytes(20).toString('base64url')}`;
    const tokenHash = hashInviteToken(rawInviteToken);
    const id = generateSortableId('tok');
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + Math.max(1, ttlHours) * 3_600_000).toISOString();

    this.db.run(
      `INSERT INTO organization_invitations (id, organization_id, invited_by_user_id, invitee_email, org_role, token_hash, status, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?);`,
      [id, organizationId, principal.userId, normalizedEmail, orgRole, tokenHash, expiresAt, now],
    );

    const row = this.db.get<InviteRow>(
      `SELECT id, organization_id, invitee_email, org_role, status, expires_at, created_at
       FROM organization_invitations WHERE id = ?;`,
      [id],
    )!;

    return {
      rawInviteToken,
      invitation: {
        id: row.id,
        organizationId: row.organization_id,
        inviteeEmail: row.invitee_email,
        orgRole: row.org_role,
        status: row.status,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
      },
    };
  }

  acceptInvitation(principal: AuthPrincipal, rawToken: string, nowIso = new Date().toISOString()): {
    organizationId: string;
    orgRole: string;
  } {
    const tokenHash = hashInviteToken(rawToken);
    const invite = this.db.get<InviteRow & { token_hash: string }>(
      `SELECT id, organization_id, invitee_email, org_role, status, expires_at, created_at, token_hash
       FROM organization_invitations WHERE token_hash = ? LIMIT 1;`,
      [tokenHash],
    );

    if (!invite || invite.status !== 'pending') {
      throw new ValidationError('Invitation token is invalid or no longer active');
    }

    if (invite.invitee_email.toLowerCase() !== principal.email.toLowerCase()) {
      throw new AuthorizationError('Invitation email does not match authenticated user');
    }

    if (new Date(invite.expires_at).getTime() <= new Date(nowIso).getTime()) {
      this.db.run(`UPDATE organization_invitations SET status = 'expired' WHERE id = ?;`, [invite.id]);
      throw new ValidationError('Invitation token has expired');
    }

    const membershipId = generateSortableId('usr');
    this.db.withTransaction(() => {
      this.db.run(
        `UPDATE organization_invitations SET status = 'accepted', accepted_at = ? WHERE id = ?;`,
        [nowIso, invite.id],
      );
      this.db.run(
        `INSERT INTO organization_memberships (id, organization_id, user_id, org_role, joined_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(organization_id, user_id) DO UPDATE SET org_role = excluded.org_role;`,
        [membershipId, invite.organization_id, principal.userId, invite.org_role, nowIso],
      );
    });

    return { organizationId: invite.organization_id, orgRole: invite.org_role };
  }
}
