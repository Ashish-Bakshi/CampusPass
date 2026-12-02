import test from 'node:test';
import assert from 'node:assert/strict';
import { createSignedQrToken, parseAndVerifyQrToken } from '../lib/qr.js';
import { eventsOverlap, findScheduleConflicts } from '../lib/schedule.js';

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

  const tamperedUser = JSON.stringify({ ...payload, userId: 'usr-attacker' });
  const res1 = parseAndVerifyQrToken(tamperedUser, secret);
  assert.equal(res1.valid, false);
  assert.equal(res1.reason, 'INVALID_SIGNATURE');

  const shortSig = JSON.stringify({ ...payload, signature: 'deadbeef' });
  const res2 = parseAndVerifyQrToken(shortSig, secret);
  assert.equal(res2.valid, false);
  assert.equal(res2.reason, 'INVALID_SIGNATURE');

  const res3 = parseAndVerifyQrToken('{not-json', secret);
  assert.equal(res3.valid, false);
  assert.equal(res3.reason, 'MALFORMED_JSON');
});

test('eventsOverlap and findScheduleConflicts detect overlapping time windows', () => {
  const hackathon = {
    id: 'evt-1',
    title: 'Hackathon',
    eventDate: '2026-12-10T09:00:00.000Z',
    durationMinutes: 360,
    venue: 'Main Auditorium',
  };

  const overlappingTalk = {
    id: 'evt-2',
    title: 'AI Lightning Talk',
    eventDate: '2026-12-10T11:00:00.000Z',
    durationMinutes: 90,
    venue: 'Studio 204',
  };

  const backToBack = {
    id: 'evt-3',
    title: 'Evening Concert',
    eventDate: '2026-12-10T15:00:00.000Z',
    durationMinutes: 120,
    venue: 'Amphitheatre',
  };

  assert.equal(eventsOverlap(hackathon, overlappingTalk), true);
  assert.equal(eventsOverlap(hackathon, backToBack), false);

  const conflicts = findScheduleConflicts(overlappingTalk, [hackathon, backToBack]);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].id, 'evt-1');
});
