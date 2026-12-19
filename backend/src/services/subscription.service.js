'use strict';

const { query, withTransaction } = require('../config/db');
const { getSetting } = require('./rhythm.service');
const { ApiError } = require('../middleware/error');

const DEFAULT_PRICING = {
  monthly: 9.99,
  annual: 79.99,
  currency: 'USD',
  monthlyProductId: 'premium_monthly',
  annualProductId: 'premium_annual',
};

async function getPricing() {
  const stored = await getSetting('pricing', DEFAULT_PRICING);
  return { ...DEFAULT_PRICING, ...stored };
}

/**
 * Grant (or extend) a paid tier on the user, starting from the later of now
 * or the current expiry so renewals never lose days.
 */
async function grantTier(client, userId, tier, days) {
  const { rows } = await client.query(
    'SELECT access_tier, tier_expiry_date FROM users WHERE id = $1 FOR UPDATE',
    [userId]
  );
  const user = rows[0];
  if (!user) throw new ApiError(404, 'User not found.', 'USER_NOT_FOUND');
  const base =
    user.access_tier === tier && user.tier_expiry_date && new Date(user.tier_expiry_date) > new Date()
      ? new Date(user.tier_expiry_date)
      : new Date();
  const expiresAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  await client.query(
    `UPDATE users SET access_tier = $2, tier_expiry_date = $3, updated_at = now() WHERE id = $1`,
    [userId, tier, expiresAt.toISOString()]
  );
  return expiresAt;
}

/** Record a completed subscription payment and activate the user's tier. */
async function activateSubscription({ userId, plan, provider, reference, amount, currency }) {
  const days = plan === 'annual' ? 365 : 30;
  return withTransaction(async (client) => {
    // Mark any previous pending rows for this reference as superseded.
    await client.query(
      `UPDATE subscriptions SET status = 'failed', updated_at = now()
        WHERE provider_reference = $1 AND status = 'pending' AND plan = $2`,
      [reference, plan]
    );
    const expiresAt = await grantTier(client, userId, 'premium', days);
    const { rows } = await client.query(
      `INSERT INTO subscriptions (user_id, plan, provider, provider_reference, status, amount, currency, starts_at, expires_at)
       VALUES ($1, $2, $3, $4, 'active', $5, $6, now(), $7)
       RETURNING *`,
      [userId, plan, provider, reference, amount, currency || 'USD', expiresAt.toISOString()]
    );
    return { subscription: rows[0], expiresAt };
  });
}

async function createPendingSubscription({ userId, plan, provider, reference, amount, currency }) {
  const { rows } = await query(
    `INSERT INTO subscriptions (user_id, plan, provider, provider_reference, status, amount, currency)
     VALUES ($1, $2, $3, $4, 'pending', $5, $6)
     RETURNING *`,
    [userId, plan, provider, reference, amount, currency || 'USD']
  );
  return rows[0];
}

async function findPendingByReference(reference) {
  const { rows } = await query(
    `SELECT * FROM subscriptions WHERE provider_reference = $1 AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
    [reference]
  );
  return rows[0] || null;
}

async function updateSubscriptionStatus(id, status, { startsAt = null, expiresAt = null } = {}) {
  await query(
    `UPDATE subscriptions SET status = $2,
            starts_at = COALESCE($3, starts_at),
            expires_at = COALESCE($4, expires_at),
            updated_at = now()
      WHERE id = $1`,
    [id, status, startsAt, expiresAt]
  );
}

async function getMySubscription(userId) {
  const { rows } = await query(
    `SELECT plan, provider, status, amount, currency, starts_at, expires_at, created_at
       FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5`,
    [userId]
  );
  const { rows: userRows } = await query(
    'SELECT access_tier, tier_expiry_date FROM users WHERE id = $1',
    [userId]
  );
  return {
    accessTier: userRows[0]?.access_tier || 'free',
    tierExpiryDate: userRows[0]?.tier_expiry_date,
    history: rows,
  };
}

/** Grant a tier outside an existing transaction (own transaction). */
async function grantTierStandalone(userId, tier, days) {
  return withTransaction((client) => grantTier(client, userId, tier, days));
}

module.exports = {
  DEFAULT_PRICING,
  getPricing,
  grantTier,
  grantTierStandalone,
  activateSubscription,
  createPendingSubscription,
  findPendingByReference,
  updateSubscriptionStatus,
  getMySubscription,
};
