import test from 'node:test';
import assert from 'node:assert/strict';
import { JwtService } from './jwt.service.js';
import { evaluatePasswordStrength, PasswordService } from './password.service.js';

test('PasswordService hashes and verifies passwords with scrypt and enforces strength', async () => {
  const pwdService = new PasswordService(1024);
  assert.equal(evaluatePasswordStrength('weak').valid, false);
  assert.equal(evaluatePasswordStrength('Password123').valid, false);
  assert.equal(evaluatePasswordStrength('AvinashTrack#2026').valid, true);

  const hash = await pwdService.hashPassword('StrongPass!2026');
  assert.ok(hash.startsWith('scrypt$1024$'));
  assert.equal(await pwdService.verifyPassword('StrongPass!2026', hash), true);
  assert.equal(await pwdService.verifyPassword('WrongPass!2026', hash), false);
});

test('JwtService signs, verifies, and rejects expired or tampered tokens', () => {
  const jwt = new JwtService('test-access-secret-key-2026', 600);
  const now = 1765000000;
  const signed = jwt.signAccessToken(
    {
      userId: 'usr_1',
      email: 'avinash@jobtrack.dev',
      role: 'job_seeker',
      sessionId: 'ses_1',
      scopes: ['job:read'],
    },
    now
  );

  const verified = jwt.verifyAccessToken(signed.token, now + 10);
  assert.equal(verified.sub, 'usr_1');
  assert.equal(verified.role, 'job_seeker');

  assert.throws(() => jwt.verifyAccessToken(signed.token, now + 700), /expired/);
  assert.throws(() => jwt.verifyAccessToken(`${signed.token}x`, now + 10), /Invalid token signature/);

  const mfaTok = jwt.signMfaChallengeToken('usr_1', 'avinash@jobtrack.dev', 300, now);
  const mfaClaims = jwt.verifyMfaChallengeToken(mfaTok, now + 10);
  assert.equal(mfaClaims.type, 'mfa_challenge');
});
