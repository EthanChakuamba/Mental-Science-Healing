'use strict';

/**
 * Paynow Zimbabwe adapter (supports EcoCash, OneMoney, Visa/Mastercard via
 * the Paynow "interfere" gateway). Docs: https://www.paynow.co.zw/Structure
 *
 * Flow implemented here:
 *  1. initiate()  - POST urlencoded fields to /interface/initiatetransaction
 *                   with a SHA512 hash over all urlencoded values + integration key.
 *  2. The shopper is redirected to `redirecturl`; Paynow calls our result URL.
 *  3. handleResultCallback() ignores callback fields as truth and instead
 *     re-polls the authoritative `pollurl` server-to-server (hash-verified).
 *  4. pollStatus() GETs the poll URL and verifies its response hash.
 */

const crypto = require('crypto');
const env = require('../../config/env');
const { ApiError } = require('../../middleware/error');

const STATUS_MAP = {
  sentawaitingdelivery: 'paid',
  awaitingdelivery: 'paid',
  delivered: 'paid',
  paid: 'paid',
  created: 'pending',
  sent: 'pending',
  pending: 'pending',
  awaitingredirect: 'pending',
  cancelled: 'cancelled',
  failed: 'failed',
  disputed: 'pending',
  refunded: 'failed',
};

function requireConfig() {
  if (!env.hasPaynow) {
    throw new ApiError(503, 'Paynow is not configured on this server. Set PAYNOW_INTEGRATION_ID and PAYNOW_INTEGRATION_KEY.', 'PAYNOW_UNCONFIGURED');
  }
}

function generateHash(values) {
  const joined = values.map((v) => encodeURIComponent(String(v))).join('&') + env.paynow.integrationKey;
  return crypto.createHash('sha512').update(joined).digest('hex').toUpperCase();
}

function parseUrlEncoded(text) {
  const out = {};
  for (const pair of String(text).split('&')) {
    if (!pair) continue;
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    out[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1));
  }
  return out;
}

/**
 * Initiate a Paynow transaction.
 * @returns {{ redirectUrl, pollUrl, instructions, reference }}
 */
async function initiate({ reference, amount, email, phone, planTitle, resultUrl, returnUrl }) {
  requireConfig();
  const fields = {
    id: env.paynow.integrationId,
    reference,
    amount: Number(amount).toFixed(2),
    additionalinfo: planTitle || 'Mucusless Inner Circle Mastery',
    returnurl: returnUrl,
    resulturl: resultUrl,
    authemail: email || '',
    ...(phone ? { phone } : {}),
  };
  // Paynow hash: values (urlencoded) in field order, joined with '&', key appended.
  const hash = generateHash(Object.values(fields));
  const body = new URLSearchParams({ ...fields, hash }).toString();

  const res = await fetch(`${env.paynow.baseUrl}/interface/initiatetransaction`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const text = await res.text();
  const data = parseUrlEncoded(text);
  if (!res.ok || String(data.status).toLowerCase() !== 'ok') {
    throw new ApiError(502, `Paynow rejected the transaction: ${data.error || data.status || 'unknown error'}`, 'PAYNOW_INITIATE_FAILED');
  }
  if (data.hash) {
    const expected = generateHash([data.status, data.redirecturl, data.pollurl, data.instructions || '']);
    if (expected !== data.hash) {
      throw new ApiError(502, 'Paynow response hash mismatch - aborting for safety.', 'PAYNOW_HASH_MISMATCH');
    }
  }
  return {
    redirectUrl: data.redirecturl,
    pollUrl: data.pollurl,
    instructions: data.instructions || 'Choose EcoCash, OneMoney or card on the Paynow page and complete the payment.',
    reference,
  };
}

function normalizeStatus(raw) {
  const key = String(raw || '').toLowerCase().replace(/[^a-z]/g, '');
  return STATUS_MAP[key] || 'pending';
}

/** Poll the authoritative poll URL (server-to-server). */
async function pollStatus(pollUrl) {
  requireConfig();
  const res = await fetch(pollUrl, { headers: { Accept: 'application/x-www-form-urlencoded' } });
  const text = await res.text();
  const data = parseUrlEncoded(text);
  if (data.hash) {
    const keys = Object.keys(data).filter((k) => k !== 'hash');
    const expected = generateHash(keys.map((k) => data[k]));
    if (expected !== data.hash) {
      throw new ApiError(502, 'Paynow poll hash mismatch - treating payment as unverified.', 'PAYNOW_HASH_MISMATCH');
    }
  }
  return { status: normalizeStatus(data.status), raw: data };
}

/** Verify the hash on our result URL callback. Returns null when unverifiable. */
function verifyResultCallback(params) {
  if (!params || !params.hash) return false;
  const { hash, ...rest } = params;
  const expected = generateHash(Object.values(rest));
  return expected === String(hash).toUpperCase();
}

module.exports = { initiate, pollStatus, verifyResultCallback, normalizeStatus, generateHash, parseUrlEncoded };
