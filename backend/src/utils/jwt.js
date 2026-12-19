'use strict';

/**
 * Minimal, dependency-free HS256 JWT implementation (sign / verify).
 * Suitable for access tokens, refresh tokens and short-lived signed media URLs.
 */

const crypto = require('crypto');

function b64url(input) {
  return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8');
}

/** @param {object} payload @param {string} secret @param {string|number} expiresIn - e.g. '12h', 900 (seconds) */
function sign(payload, secret, expiresIn = '1h') {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  let exp;
  if (typeof expiresIn === 'number') {
    exp = now + expiresIn;
  } else {
    const m = /^(\d+)([smhd])$/.exec(String(expiresIn));
    if (!m) throw new Error(`Invalid expiresIn: ${expiresIn}`);
    const mult = { s: 1, m: 60, h: 3600, d: 86400 }[m[2]];
    exp = now + parseInt(m[1], 10) * mult;
  }
  const body = { ...payload, iat: now, exp };
  const head = b64url(JSON.stringify(header));
  const data = b64url(JSON.stringify(body));
  const sig = crypto.createHmac('sha256', secret).update(`${head}.${data}`).digest('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${head}.${data}.${sig}`;
}

/** @returns {object|null} payload, or null when invalid/expired. */
function verify(token, secret) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [head, data, sig] = parts;
  let header;
  try {
    header = JSON.parse(b64urlDecode(head));
  } catch {
    return null;
  }
  if (!header || header.alg !== 'HS256') return null;
  const expected = crypto.createHmac('sha256', secret).update(`${head}.${data}`).digest();
  let given;
  try {
    given = Buffer.from(sig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  } catch {
    return null;
  }
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  let payload;
  try {
    payload = JSON.parse(b64urlDecode(data));
  } catch {
    return null;
  }
  if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) return null;
  return payload;
}

module.exports = { sign, verify };
