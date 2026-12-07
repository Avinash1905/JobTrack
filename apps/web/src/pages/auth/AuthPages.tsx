import { useState, type FormEvent } from 'react';
import type { UserRole } from '@jobtrack/shared';
import { useAuth } from '../../lib/auth-context';
import { Link, useRouter } from '../../lib/router';
import { apiRequest } from '../../lib/api-client';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';

export function LoginPage() {
  const { login, completeMfa, pendingMfaChallengeToken } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.mfaRequired) {
        pushToast({ title: 'Welcome back', tone: 'success' });
        navigate('/');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMfa(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await completeMfa(totpCode);
      pushToast({ title: 'MFA verified', tone: 'success' });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 440, margin: '48px auto' }}>
      <Card>
        <CardHeader
          title={pendingMfaChallengeToken ? 'Two-Factor Verification' : 'Sign in to JobTrack'}
          subtitle="Manage applications, resumes, interviews, and placement drives."
        />
        <CardBody>
          {error && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 6,
                background: 'var(--danger-bg)',
                color: 'var(--danger-text)',
                marginBottom: 14,
              }}
            >
              {error}
            </div>
          )}

          {!pendingMfaChallengeToken ? (
            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Input
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="avinash@example.com"
              />
              <Input
                label="Password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
              <Button type="submit" loading={submitting}>
                Sign In
              </Button>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <Link to="/register">Create an account</Link>
                <Link to="/forgot-password">Forgot password?</Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleMfa} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Input
                label="Authenticator Code or Backup Code"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
              />
              <Button type="submit" loading={submitting}>
                Verify &amp; Continue
              </Button>
            </form>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

const ROLE_OPTIONS: Array<{ label: string; value: Exclude<UserRole, 'admin'> }> = [
  { label: 'Job Seeker', value: 'job_seeker' },
  { label: 'Student (Campus Placement)', value: 'student' },
  { label: 'Recruiter / Hiring Team', value: 'recruiter' },
  { label: 'Placement Officer', value: 'placement_officer' },
  { label: 'Career Mentor', value: 'mentor' },
];

export function RegisterPage() {
  const { register } = useAuth();
  const { navigate } = useRouter();
  const { pushToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('job_seeker');
  const [organizationName, setOrganizationName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const needsOrg = role === 'recruiter' || role === 'placement_officer';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        fullName,
        email,
        password,
        role,
        ...(needsOrg && organizationName ? { organizationName } : {}),
      });
      pushToast({ title: 'Account created', tone: 'success' });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 480, margin: '40px auto' }}>
      <Card>
        <CardHeader
          title="Create your JobTrack account"
          subtitle="Choose your role to customize your workspace."
        />
        <CardBody>
          {error && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 6,
                background: 'var(--danger-bg)',
                color: 'var(--danger-text)',
                marginBottom: 14,
              }}
            >
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Avinash"
            />
            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Select
              label="Account Role"
              options={ROLE_OPTIONS}
              value={role}
              onChange={(e) => setRole(e.target.value as Exclude<UserRole, 'admin'>)}
            />
            {needsOrg && (
              <Input
                label={role === 'placement_officer' ? 'University / Institution Name' : 'Company Name'}
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
              />
            )}
            <Input
              label="Password"
              type="password"
              required
              helperText="At least 8 characters with uppercase, lowercase, and numeric digits."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" loading={submitting}>
              Create Account
            </Button>
            <div style={{ fontSize: 13 }}>
              Already have an account? <Link to="/login">Sign in</Link>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

export function ForgotResetPasswordPage() {
  const { pushToast } = useToast();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [requested, setRequested] = useState(false);

  async function requestReset(e: FormEvent) {
    e.preventDefault();
    const res = await apiRequest<{ accepted: boolean; devResetToken?: string }>(
      '/api/v1/auth/password/reset-request',
      { method: 'POST', body: { email } }
    );
    if (res.devResetToken) setToken(res.devResetToken);
    setRequested(true);
    pushToast({ title: 'Reset instructions dispatched', tone: 'info' });
  }

  async function confirmReset(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/v1/auth/password/reset-confirm', {
      method: 'POST',
      body: { token, newPassword },
    });
    pushToast({ title: 'Password updated', tone: 'success' });
  }

  return (
    <div style={{ maxWidth: 460, margin: '40px auto' }}>
      <Card>
        <CardHeader title="Reset Password" subtitle="Request a reset token and set a new password." />
        <CardBody>
          {!requested ? (
            <form onSubmit={requestReset} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Input
                label="Account Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit">Send Reset Token</Button>
            </form>
          ) : (
            <form onSubmit={confirmReset} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Input label="Reset Token" required value={token} onChange={(e) => setToken(e.target.value)} />
              <Input
                label="New Password"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Button type="submit">Update Password</Button>
            </form>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
