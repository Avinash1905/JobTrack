import { useState, type FormEvent } from 'react';
import { Key, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export interface SessionSummary {
  id: string;
  ipAddress: string;
  userAgent: string;
  deviceLabel: string | null;
  lastActiveAt: string;
}

export interface ApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  createdAt: string;
  revokedAt: string | null;
}

export function SecuritySettingsPage({
  initialSessions = [],
  initialApiKeys = [],
}: {
  initialSessions?: SessionSummary[];
  initialApiKeys?: ApiKeySummary[];
}) {
  const { accessToken, user } = useAuth();
  const { pushToast } = useToast();
  const [sessions, setSessions] = useState<SessionSummary[]>(initialSessions);
  const [apiKeys, setApiKeys] = useState<ApiKeySummary[]>(initialApiKeys);
  const [keyName, setKeyName] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [mfaEnrollment, setMfaEnrollment] = useState<{
    deviceId: string;
    secret: string;
    backupCodes: string[];
  } | null>(null);
  const [totpCode, setTotpCode] = useState('');

  async function loadSecurityData() {
    if (!accessToken) return;
    const [sessList, keyList] = await Promise.all([
      apiRequest<SessionSummary[]>('/api/v1/auth/sessions', { token: accessToken }),
      apiRequest<ApiKeySummary[]>('/api/v1/auth/api-keys', { token: accessToken }),
    ]);
    setSessions(sessList);
    setApiKeys(keyList);
  }

  async function startMfa() {
    if (!accessToken) return;
    const res = await apiRequest<{ deviceId: string; secret: string; backupCodes: string[] }>(
      '/api/v1/auth/mfa/enroll',
      { method: 'POST', token: accessToken, body: { label: 'Authenticator App' } }
    );
    setMfaEnrollment(res);
  }

  async function verifyMfa(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !mfaEnrollment) return;
    await apiRequest('/api/v1/auth/mfa/verify', {
      method: 'POST',
      token: accessToken,
      body: { deviceId: mfaEnrollment.deviceId, code: totpCode },
    });
    setMfaEnrollment(null);
    setTotpCode('');
    pushToast({ title: 'Two-factor authentication enabled', tone: 'success' });
  }

  async function createKey(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !keyName.trim()) return;
    const res = await apiRequest<{ apiKey: ApiKeySummary; plaintextKey: string }>(
      '/api/v1/auth/api-keys',
      {
        method: 'POST',
        token: accessToken,
        body: { name: keyName.trim(), scopes: ['job:read', 'application:read', 'application:write'] },
      }
    );
    setCreatedSecret(res.plaintextKey);
    setKeyName('');
    setApiKeys((prev) => [res.apiKey, ...prev]);
    pushToast({ title: 'API key generated', tone: 'success' });
  }

  async function revokeSession(sessionId: string) {
    if (!accessToken) return;
    await apiRequest(`/api/v1/auth/sessions/${sessionId}`, { method: 'DELETE', token: accessToken });
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    pushToast({ title: 'Session revoked', tone: 'info' });
  }

  async function revokeKey(keyId: string) {
    if (!accessToken) return;
    await apiRequest(`/api/v1/auth/api-keys/${keyId}`, { method: 'DELETE', token: accessToken });
    setApiKeys((prev) => prev.filter((k) => k.id !== keyId));
    pushToast({ title: 'API key revoked', tone: 'info' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Card>
        <CardHeader
          title="Two-Factor Authentication (TOTP)"
          subtitle="Protect your JobTrack account with an authenticator app and recovery codes."
          actions={
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Badge tone={user?.mfaEnabled ? 'success' : 'warning'}>
                {user?.mfaEnabled ? 'Enabled' : 'Not Configured'}
              </Badge>
              <Button size="sm" variant="secondary" onClick={loadSecurityData}>
                Refresh Security State
              </Button>
            </div>
          }
        />
        <CardBody>
          {!mfaEnrollment ? (
            <Button leftIcon={<ShieldCheck size={16} />} onClick={startMfa}>
              Configure Authenticator App
            </Button>
          ) : (
            <form onSubmit={verifyMfa} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <strong>Secret Key:</strong> <code>{mfaEnrollment.secret}</code>
              </div>
              <div>
                <strong>Backup Codes:</strong>{' '}
                <span>{mfaEnrollment.backupCodes.join(' , ')}</span>
              </div>
              <div style={{ maxWidth: 260 }}>
                <Input
                  label="6-Digit Verification Code"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                />
              </div>
              <div>
                <Button type="submit">Verify &amp; Activate MFA</Button>
              </div>
            </form>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Active Sessions"
          subtitle="Devices currently signed in to your account."
          actions={<Smartphone size={18} />}
        />
        <CardBody>
          <DataTable
            columns={[
              { key: 'device', header: 'Device', render: (s) => s.deviceLabel || 'Web Session' },
              { key: 'ip', header: 'IP Address', render: (s) => s.ipAddress },
              { key: 'active', header: 'Last Active', render: (s) => s.lastActiveAt },
              {
                key: 'actions',
                header: 'Actions',
                render: (s) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Revoke session ${s.id}`}
                    onClick={() => revokeSession(s.id)}
                  >
                    <Trash2 size={14} />
                  </Button>
                ),
              },
            ]}
            rows={sessions}
            rowKey={(s) => s.id}
            emptyMessage="No active sessions loaded."
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Developer API Keys"
          subtitle="Create scoped API tokens for automation scripts and external integrations."
          actions={<Key size={18} />}
        />
        <CardBody>
          <form onSubmit={createKey} style={{ display: 'flex', gap: 10, marginBottom: 16, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Input
                label="New Key Label"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder="Resume Sync CLI"
              />
            </div>
            <Button type="submit">Generate Key</Button>
          </form>

          {createdSecret && (
            <div
              style={{
                padding: 12,
                borderRadius: 6,
                background: 'var(--info-bg)',
                color: 'var(--info-text)',
                marginBottom: 14,
              }}
            >
              Copy this API key now (shown once): <code>{createdSecret}</code>
            </div>
          )}

          <DataTable
            columns={[
              { key: 'name', header: 'Name', render: (k) => k.name },
              { key: 'prefix', header: 'Prefix', render: (k) => <code>{k.keyPrefix}</code> },
              { key: 'scopes', header: 'Scopes', render: (k) => k.scopes.join(', ') },
              {
                key: 'actions',
                header: 'Actions',
                render: (k) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Revoke API key ${k.name}`}
                    onClick={() => revokeKey(k.id)}
                  >
                    <Trash2 size={14} />
                  </Button>
                ),
              },
            ]}
            rows={apiKeys.filter((k) => !k.revokedAt)}
            rowKey={(k) => k.id}
            emptyMessage="No API keys created yet."
          />
        </CardBody>
      </Card>
    </div>
  );
}
