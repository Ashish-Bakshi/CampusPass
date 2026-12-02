import test from 'node:test';
import assert from 'node:assert/strict';
import { createSignedQrToken, parseAndVerifyQrToken } from '../lib/qr.js';

test('createSignedQrToken and parseAndVerifyQrToken verify valid payload', () => {
  const secret = 'unit-test-secret';
  const identity = {
    registrationId: 'reg-123',
    eventId: 'evt-456',
    userId: 'usr-789',
  };

  const { payload, tokenString } = createSignedQrToken(identity, secret);
  assert.equal(payload.registrationId, identity.registrationId);
  assert.equal(payload.eventId, identity.eventId);
  assert.equal(payload.userId, identity.userId);
  assert.equal(typeof payload.signature, 'string');
  assert.equal(payload.signature.length, 64);

  const verified = parseAndVerifyQrToken(tokenString, secret);
  assert.equal(verified.valid, true);
  assert.deepEqual(verified.payload, payload);
});

test('parseAndVerifyQrToken rejects tampered payload or signature', () => {
  const secret = 'unit-test-secret';
  const { payload } = createSignedQrToken(
    { registrationId: 'reg-1', eventId: 'evt-1', userId: 'usr-1' },
    secret
  );

  // Tamper userId
  const tamperedUser = JSON.stringify({ ...payload, userId: 'usr-attacker' });
  const res1 = parseAndVerifyQrToken(tamperedUser, secret);
  assert.equal(res1.valid, false);
  assert.equal(res1.reason, 'INVALID_SIGNATURE');

  // Tamper signature with shorter length (must not throw timingSafeEqual error)
  const shortSig = JSON.stringify({ ...payload, signature: 'deadbeef' });
  const res2 = parseAndVerifyQrToken(shortSig, secret);
  assert.equal(res2.valid, false);
  assert.equal(res2.reason, 'INVALID_SIGNATURE');

  // Malformed JSON
  const res3 = parseAndVerifyQrToken('{not-json', secret);
  assert.equal(res3.valid, false);
  assert.equal(res3.reason, 'MALFORMED_JSON');
});
