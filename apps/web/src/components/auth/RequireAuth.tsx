import type { ReactNode } from 'react';
import type { UserRole } from '@jobtrack/shared';
import { useAuth } from '../../lib/auth-context';
import { Card, CardBody, CardHeader } from '../ui/Card';
import { Link } from '../../lib/router';

export function RequireAuth({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <Card>
        <CardBody>Loading session...</CardBody>
      </Card>
    );
  }
  if (!user) {
    return (
      <>
        {fallback ?? (
          <Card>
            <CardHeader title="Sign in required" subtitle="Please authenticate to access this workspace." />
            <CardBody>
              <Link to="/login" className="jt-btn jt-btn-primary jt-btn-md">
                Go to Sign In
              </Link>
            </CardBody>
          </Card>
        )}
      </>
    );
  }
  return <>{children}</>;
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) {
    return (
      <Card>
        <CardHeader
          title="Access Restricted"
          subtitle={`Missing required permission: ${permission}`}
        />
        <CardBody>
          Your current account role does not permit viewing this section.
        </CardBody>
      </Card>
    );
  }
  return <>{children}</>;
}

export function RequireRole({
  roles,
  children,
}: {
  roles: readonly UserRole[];
  children: ReactNode;
}) {
  const { hasRole } = useAuth();
  if (!hasRole(roles)) {
    return (
      <Card>
        <CardHeader title="Role Restricted" subtitle={`Allowed roles: ${roles.join(', ')}`} />
        <CardBody>Switch to an authorized account role to access this view.</CardBody>
      </Card>
    );
  }
  return <>{children}</>;
}
