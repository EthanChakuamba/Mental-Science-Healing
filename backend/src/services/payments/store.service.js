'use strict';

/**
 * Store subscription verification for Google Play Billing and Apple In-App
 * Purchases. The mobile client completes the purchase in-store, then posts
 * the purchase token / receipt here; the server verifies it against the
 * store and grants premium accordingly.
 */

const crypto = require('crypto');
const env = require('../../config/env');
const { ApiError } = require('../../middleware/error');

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ANDROIDPUBLISHER_BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3';

function requireGoogleConfig() {
  if (!env.hasGoogle) {
    throw new ApiError(503, 'Google Play verification is not configured. Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY.', 'GOOGLE_UNCONFIGURED');
  }
}

function requireAppleConfig() {
  if (!env.hasApple) {
    throw new ApiError(503, 'Apple verification is not configured. Set APPLE_SHARED_SECRET.', 'APPLE_UNCONFIGURED');
  }
}

/** Sign a service-account JWT with RS256 using Node's crypto. */
function signServiceAccountJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: env.google.serviceAccountEmail,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: GOOGLE_TOKEN_URL,
    iat: now,
    exp: now + 3600,
  };
  const b64 = (obj) =>
    Buffer.from(JSON.stringify(obj)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const head = b64(header);
  const data = b64(claims);
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${head}.${data}`);
  const sig = signer.sign(env.google.privateKey).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${head}.${data}.${sig}`;
}

async function getGoogleAccessToken() {
  requireGoogleConfig();
  const assertion = signServiceAccountJwt();
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new ApiError(502, `Google auth failed: ${data.error_description || data.error || 'unknown error'}`, 'GOOGLE_AUTH_FAILED');
  }
  return data.access_token;
}

/**
 * Verify a Google Play subscriptionsv2 purchase token.
 * @returns {{ productId, expiresAt, verified: true }}
 */
async function verifyGooglePurchase(purchaseToken) {
  requireGoogleConfig();
  const accessToken = await getGoogleAccessToken();
  const url = `${ANDROIDPUBLISHER_BASE}/applications/${encodeURIComponent(env.google.packageName)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = await res.json();
  if (!res.ok) {
    throw new ApiError(400, `Google Play rejected this purchase token: ${data.error?.message || res.status}`, 'STORE_TOKEN_INVALID');
  }
  // subscriptionsv2: pick the line item with the furthest expiry.
  const items = (data.lineItems || []).filter((li) => li.expiryTime);
  if (!items.length) {
    throw new ApiError(400, 'Purchase token has no active subscription line items.', 'STORE_TOKEN_INVALID');
  }
  items.sort((a, b) => new Date(b.expiryTime) - new Date(a.expiryTime));
  const best = items[0];
  return {
    productId: best.productId || null,
    expiresAt: new Date(best.expiryTime),
    verified: true,
  };
}

/**
 * Verify an Apple App Store receipt (verifyReceipt, with automatic sandbox
 * fallback when production rejects a sandbox receipt with status 21007).
 * @returns {{ productId, expiresAt, verified: true }}
 */
async function verifyAppleReceipt(receiptData) {
  requireAppleConfig();
  const post = async (url) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        'receipt-data': receiptData,
        password: env.apple.sharedSecret,
        'exclude-old-transactions': true,
      }),
    });
    return res.json();
  };

  let data = await post(env.apple.verifyUrl);
  if (Number(data.status) === 21007) {
    // Receipt was created in sandbox (e.g. StoreKit testing) - retry there.
    data = await post(env.apple.sandboxVerifyUrl);
  }
  if (Number(data.status) !== 0) {
    throw new ApiError(400, `Apple receipt validation failed (status ${data.status}).`, 'STORE_TOKEN_INVALID');
  }
  const latest = (data.latest_receipt_info || data.receipt?.in_app || [])[0];
  if (!latest || !latest.expires_date_ms) {
    throw new ApiError(400, 'Receipt contains no auto-renewing subscription record.', 'STORE_TOKEN_INVALID');
  }
  if (env.apple.bundleId && data.bundle_id && data.bundle_id !== env.apple.bundleId) {
    throw new ApiError(400, 'Receipt bundle id does not match this app.', 'STORE_TOKEN_INVALID');
  }
  return {
    productId: latest.product_id || null,
    expiresAt: new Date(parseInt(latest.expires_date_ms, 10)),
    verified: true,
  };
}

/** Map a store product id to a plan (monthly/annual) using known product ids. */
function planFromProductId(productId, pricing) {
  if (!productId) return null;
  const ids = {
    [pricing.monthlyProductId]: 'monthly',
    [pricing.annualProductId]: 'annual',
  };
  return ids[productId] || (String(productId).includes('annual') ? 'annual' : 'monthly');
}

module.exports = { verifyGooglePurchase, verifyAppleReceipt, planFromProductId, getGoogleAccessToken };
