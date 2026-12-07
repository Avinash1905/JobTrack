import { AuthorizationError, type UserRole } from '@jobtrack/shared';
import type { DatabaseConnection } from '../../db/index.js';
import type { AuthPrincipal } from '../../http/context.js';
import { ROLE_PERMISSION_MAP } from '../auth/identity.seed.js';

export interface ResourceOwnership {
  ownerUserId?: string | null;
  organizationId?: string | null;
}

export class RbacService {
  private readonly db: DatabaseConnection;
  private readonly cache = new Map<UserRole, Set<string>>();

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  clearCache(): void {
    this.cache.clear();
  }

  getPermissionsForRole(role: UserRole): string[] {
    let cached = this.cache.get(role);
    if (!cached) {
      const rows = this.db.all<{ permission_code: string }>(
        'SELECT permission_code FROM role_permissions WHERE role_name = ?;',
        [role]
      );
      if (rows.length > 0) {
        cached = new Set(rows.map((r) => r.permission_code));
      } else {
        cached = new Set(ROLE_PERMISSION_MAP[role] ?? []);
      }
      this.cache.set(role, cached);
    }
    return [...cached];
  }

  hasPermission(principal: AuthPrincipal, permission: string): boolean {
    if (principal.role === 'admin') {
      return true;
    }
    if (principal.scopes.includes('*') || principal.scopes.includes(permission)) {
      return true;
    }
    const rolePerms = new Set(this.getPermissionsForRole(principal.role));
    return rolePerms.has(permission);
  }

  assertPermission(principal: AuthPrincipal, permission: string): void {
    if (!this.hasPermission(principal, permission)) {
      throw new AuthorizationError(`Missing required permission: ${permission}`);
    }
  }

  assertAnyRole(principal: AuthPrincipal, allowedRoles: readonly UserRole[]): void {
    if (principal.role === 'admin') return;
    if (!allowedRoles.includes(principal.role)) {
      throw new AuthorizationError(
        `Role '${principal.role}' is not permitted for this operation`
      );
    }
  }

  assertResourceAccess(principal: AuthPrincipal, resource: ResourceOwnership): void {
    if (principal.role === 'admin') return;
    if (resource.ownerUserId && resource.ownerUserId === principal.userId) return;
    if (
      resource.organizationId &&
      principal.organizationId &&
      resource.organizationId === principal.organizationId &&
      (principal.role === 'recruiter' || principal.role === 'placement_officer')
    ) {
      return;
    }
    throw new AuthorizationError('You do not have access to this resource');
  }
}
