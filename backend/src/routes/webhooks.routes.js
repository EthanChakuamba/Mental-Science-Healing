'use strict';

const express = require('express');
const { query } = require('../config/db');
const env = require('../config/env');
const { asyncHandler, ApiError } = require('../middleware/error');
const subscription = require('../services/subscription.service');
const stripe = require('../services/payments/stripe.service');
const paynow = require('../services/payments/paynow.service');

const router = express.Router();

/**
 * POST /api/webhooks/stripe
 * NOTE: mounted with express.raw() in server.js BEFORE the JSON parser so the
 * signature is computed over the exact bytes Stripe sent.
 */
router.post(
  '/stripe',
  asyncHandler(async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
    const signature = req.headers['stripe-signature'] || '';

    if (!env.stripe.webhookSecret || !stripe.verifyWebhookSignature(rawBody, signature, env.stripe.webhookSecret)) {
      throw new ApiError(400, 'Invalid Stripe webhook signature.', 'WEBHOOK_BAD_SIGNATURE');
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      throw new ApiError(400, 'Malformed webhook payload.', 'WEBHOOK_BAD_PAYLOAD');
    }

    await query('INSERT INTO payment_events (provider, event_type, payload) VALUES ($1, $2, $3::jsonb)', [
      'stripe',
      event.type || 'unknown',
      rawBody,
    ]);

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const userId = session.metadata?.userId || session.client_reference_id;
        const plan = session.metadata?.plan || 'monthly';
        if (userId && session.payment_status === 'paid') {
          await subscription.activateSubscription({
            userId,
            plan,
            provider: 'stripe',
            reference: session.id,
            amount: (session.amount_total || 0) / 100,
            currency: (session.currency || 'usd').toUpperCase(),
          });
        }
        break;
      }
      case 'invoice.paid': {
        // Renewal invoices: extend the subscriber's premium window to the new period end.
        const invoice = event.data.object;
        const subId = invoice.subscription;
        if (subId && invoice.metadata?.userId) {
          const sub = await stripe.retrieveSubscription(subId);
          const periodEnd = sub.currentPeriodEnd || new Date(Date.now() + 30 * 24 * 3600 * 1000);
          const days = Math.max(1, Math.ceil((periodEnd - Date.now()) / (24 * 3600 * 1000)));
          await subscription.grantTierStandalone(invoice.metadata.userId, 'premium', days);
        }
        break;
      }
      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        if (sub.metadata?.userId) {
          await query(
            `UPDATE subscriptions SET status = 'cancelled', updated_at = now()
              WHERE provider = 'stripe' AND provider_reference = $1`,
            [sub.id]
          );
        }
        break;
      }
      default:
        break; // unhandled event types are stored (above) and acknowledged
    }

    res.json({ received: true });
  })
);

/**
 * GET|POST /api/webhooks/paynow
 * Paynow calls the configured result URL. We verify its hash, then re-poll the
 * authoritative poll URL before granting anything.
 */
const paynowHandler = asyncHandler(async (req, res) => {
  const params = { ...(req.query || {}), ...(req.body && !Buffer.isBuffer(req.body) ? req.body : {}) };
  await query('INSERT INTO payment_events (provider, event_type, payload) VALUES ($1, $2, $3::jsonb)', [
    'paynow',
    'result_callback',
    JSON.stringify(params),
  ]);

  const signatureOk = paynow.verifyResultCallback(params);
  if (!signatureOk && !params.pollurl) {
    throw new ApiError(400, 'Paynow callback hash mismatch and no poll URL provided.', 'WEBHOOK_BAD_SIGNATURE');
  }

  let status = paynow.normalizeStatus(params.status);
  if (params.pollurl) {
    // Poll server-to-server - authoritative, hash-verified by pollStatus().
    const polled = await paynow.pollStatus(params.pollurl);
    status = polled.status;
  }

  const reference = params.reference;
  if (reference) {
    const sub = await subscription.findPendingByReference(reference) ||
      (await query('SELECT * FROM subscriptions WHERE provider_reference = $1 ORDER BY created_at DESC LIMIT 1', [reference])).rows[0];
    if (sub) {
      if (status === 'paid') {
        await subscription.updateSubscriptionStatus(sub.id, 'active');
        await subscription.grantTierStandalone(sub.user_id, 'premium', sub.plan === 'annual' ? 365 : 30);
      } else if (status !== 'pending') {
        await subscription.updateSubscriptionStatus(sub.id, status);
      }
    }
  }

  // Paynow expects a simple 200 acknowledgement (or a redirect for GET).
  if (req.method === 'GET') {
    res.redirect(302, `${process.env.PAYNOW_RETURN_REDIRECT || 'https://mucusless.app'}/subscription-result?status=${status}`);
  } else {
    res.json({ received: true, status });
  }
});

router.get('/paynow', paynowHandler);
router.post('/paynow', express.urlencoded({ extended: false }), paynowHandler);

module.exports = router;
