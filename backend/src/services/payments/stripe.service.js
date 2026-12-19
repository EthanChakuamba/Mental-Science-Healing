'use strict';

/**
 * Stripe Checkout adapter (global cards) - implemented directly against the
 * Stripe REST API with Node's built-in fetch (no SDK dependency needed).
 * Includes webhook signature verification per Stripe's documented algorithm.
 */

const crypto = require('crypto');
const env = require('../../config/env');
const { ApiError } = require('../../middleware/error');

function requireConfig() {
  if (!env.hasStripe) {
    throw new ApiError(503, 'Stripe is not configured on this server. Set STRIPE_SECRET_KEY.', 'STRIPE_UNCONFIGURED');
  }
}

async function stripeRequest(path, params) {
  requireConfig();
  const headers = {
    Authorization: `Bearer ${env.stripe.secretKey}`,
    'Stripe-Version': '2024-06-20',
  };
  let body;
  if (params) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(params).toString();
  }
  const res = await fetch(`${env.stripe.apiBase}${path}`, { method: params ? 'POST' : 'GET', headers, body });
  const data = await res.json();
  if (!res.ok) {
    const message = data?.error?.message || `Stripe request failed (${res.status})`;
    throw new ApiError(502, message, 'STRIPE_API_ERROR');
  }
  return data;
}

/** Create a Checkout Session for a monthly/annual subscription. */
async function createCheckoutSession({ user, plan, successUrl, cancelUrl }) {
  requireConfig();
  const pricing = plan === 'annual'
    ? { amount: 7999, interval: 'year', name: 'Inner Circle Mastery - Annual' }
    : { amount: 999, interval: 'month', name: 'Inner Circle Mastery - Monthly' };

  const params = {
    mode: 'subscription',
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: user.id,
    customer_email: user.email,
    'metadata[userId]': user.id,
    'metadata[plan]': plan,
    'subscription_data[metadata][userId]': user.id,
    'subscription_data[metadata][plan]': plan,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': env.stripe.currency,
    'line_items[0][price_data][unit_amount]': String(pricing.amount),
    'line_items[0][price_data][recurring][interval]': pricing.interval,
    'line_items[0][price_data][product_data][name]': pricing.name,
    'line_items[0][price_data][product_data][description]':
      'Guided meditations, offline audio, advanced vitality analytics and direct Healer Q&A.',
  };
  const session = await stripeRequest('/checkout/sessions', params);
  return { id: session.id, url: session.url };
}

/** Retrieve a session (used for the client-side "did payment complete?" poll). */
async function retrieveSession(sessionId) {
  const session = await stripeRequest(`/checkout/sessions/${encodeURIComponent(sessionId)}`);
  return {
    id: session.id,
    paymentStatus: session.payment_status,
    subscriptionId: session.subscription || null,
    metadata: session.metadata || {},
  };
}

async function retrieveSubscription(subscriptionId) {
  const sub = await stripeRequest(`/subscriptions/${encodeURIComponent(subscriptionId)}`);
  return {
    id: sub.id,
    status: sub.status,
    currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
    metadata: sub.metadata || {},
  };
}

/** Stripe webhook signature verification (documented algorithm, no SDK). */
function verifyWebhookSignature(rawBody, sigHeader, secret, toleranceSeconds = 300) {
  if (!sigHeader || !secret) return false;
  const parts = sigHeader.split(',').map((p) => p.split('=').map((s) => s.trim()));
  const timestamp = parts.find((p) => p[0] === 't')?.[1];
  const signatures = parts.filter((p) => p[0] === 'v1').map((p) => p[1]);
  if (!timestamp || signatures.length === 0) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - parseInt(timestamp, 10));
  if (Number.isNaN(age) || age > toleranceSeconds) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  return signatures.some((sig) => {
    const a = Buffer.from(expected);
    const b = Buffer.from(String(sig));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

module.exports = { createCheckoutSession, retrieveSession, retrieveSubscription, verifyWebhookSignature, requireConfig };
