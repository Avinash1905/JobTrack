import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateBase32Secret,
  generateNumericOtp,
  generateSecureToken,
  generateTotpCode,
  hmacSha256Hex,
  safeEqualStrings,
  sha256Hex,
  verifyHmacSignature,
  verifyTotpCode,
} from './crypto.js';

test('crypto helpers perform HMAC signing and timing-safe verification', () => {
  const sig = hmacSha256Hex('secret-key', '{"event":"application.created"}');
  assert.equal(verifyHmacSignature('secret-key', '{"event":"application.created"}', sig), true);
  assert.equal(verifyHmacSignature('wrong-key', '{"event":"application.created"}', sig), false);
  assert.equal(safeEqualStrings('abc', 'abcd'), false);
  assert.equal(sha256Hex('jobtrack').length, 64);
});

test('TOTP generation and verification validates current and adjacent windows', () => {
  const secret = generateBase32Secret();
  const now = 1765000000000;
  const code = generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, code, now + 30000, 1), true);
  assert.equal(verifyTotpCode(secret, '000000', now, 0) && code !== '000000', false);
  assert.equal(generateNumericOtp(6).length, 6);
  assert.ok(generateSecureToken(24).length >= 32);
});
