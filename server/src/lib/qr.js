import crypto from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Computes an HMAC-SHA256 hex signature for a ticket identity tuple.
 */
export function computeQrSignature({ registrationId, eventId, userId }, secret = env.qrHmacSecret) {
  const message = `${registrationId}:${eventId}:${userId}`;
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

/**
 * Generates an HMAC-signed JSON payload object and serialized string for a QR ticket.
 */
export function createSignedQrToken({ registrationId, eventId, userId }, secret = env.qrHmacSecret) {
  const signature = computeQrSignature({ registrationId, eventId, userId }, secret);
  const payload = { registrationId, eventId, userId, signature };
  return {
    payload,
    tokenString: JSON.stringify(payload),
  };
}

/**
 * Parses and verifies an HMAC-signed QR token (JSON string or parsed object) in constant time.
 */
export function parseAndVerifyQrToken(rawInput, secret = env.qrHmacSecret) {
  let payload = rawInput;

  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { valid: false, reason: 'EMPTY_TOKEN', message: 'QR token is empty' };
    }
    try {
      payload = JSON.parse(trimmed);
    } catch {
      return { valid: false, reason: 'MALFORMED_JSON', message: 'Invalid or unreadable QR payload' };
    }
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, reason: 'INVALID_STRUCTURE', message: 'Invalid QR payload format' };
  }

  const { registrationId, eventId, userId, signature } = payload;

  if (
    typeof registrationId !== 'string' ||
    typeof eventId !== 'string' ||
    typeof userId !== 'string' ||
    typeof signature !== 'string' ||
    !registrationId ||
    !eventId ||
    !userId ||
    !signature
  ) {
    return { valid: false, reason: 'MISSING_FIELDS', message: 'QR payload is missing required fields' };
  }

  const expectedHex = computeQrSignature({ registrationId, eventId, userId }, secret);
  const providedBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');

  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false, reason: 'INVALID_SIGNATURE', message: 'Invalid or tampered QR signature' };
  }

  return {
    valid: true,
    payload: { registrationId, eventId, userId, signature },
  };
}
