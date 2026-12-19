'use strict';

const express = require('express');
const { query } = require('../config/db');
const env = require('../config/env');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');
const subscription = require('../services/subscription.service');
const paynow = require('../services/payments/paynow.service');
const stripe = require('../services/payments/stripe.service');
const store = require('../services/payments/store.service');

const router = express.Router();
const VALID_PLANS = ['monthly', 'annual'];

/** GET /api/subscriptions/plans - public pricing for paywall screens. */
router.get(
  '/plans',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const pricing = await subscription.getPricing();
    res.json({
      pricing,
      providers: {
        stripe: env.hasStripe,
        paynow: env.hasPaynow,
        googlePlay: env.hasGoogle,
        apple: env.hasApple,
      },
    });
  })
);

/** GET /api/subscriptions/me */
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json(await subscription.getMySubscription(req.user.id));
  })
);

/** POST /api/subscriptions/paynow/initiate {plan} - EcoCash / OneMoney / cards via Paynow. */
router.post(
  '/paynow/initiate',
  authenticate,
  asyncHandler(async (req, res) => {
    const plan = String(req.body?.plan || '');
    if (!VALID_PLANS.includes(plan)) throw new ApiError(400, 'plan must be "monthly" or "annual".', 'VALIDATION');
    const pricing = await subscription.getPricing();
    const amount = plan === 'annual' ? pricing.annual : pricing.monthly;
    const reference = `PW-${req.user.id.slice(0, 8)}-${Date.now()}`;
    const resultUrl = `${env.publicApiUrl.replace(/\/$/, '')}/api/webhooks/paynow`;
    const returnUrl = String(req.body?.returnUrl || `${env.publicApiUrl}/subscriptions/paynow/return?ref=${reference}`);

    await subscription.createPendingSubscription({
      userId: req.user.id,
      plan,
      provider: 'paynow',
      reference,
      amount,
      currency: pricing.currency,
    });

    const initiated = await paynow.initiate({
      reference,
      amount,
      email: req.user.email,
      phone: req.body?.phone || req.user.phone || undefined,
      planTitle: plan === 'annual' ? 'Inner Circle Mastery - Annual' : 'Inner Circle Mastery - Monthly',
      resultUrl,
      returnUrl,
    });

    // Persist the authoritative poll URL so /paynow/status can verify server-to-server.
    await query(
      `INSERT INTO payment_events (provider, event_type, payload)
       VALUES ('paynow', 'initiated', $1::jsonb)`,
      [JSON.stringify({ reference, pollUrl: initiated.pollUrl, userId: req.user.id, plan })]
    );

    res.status(201).json({
      reference,
      redirectUrl: initiated.redirectUrl,
      pollUrlHint: initiated.pollUrl,
      instructions: initiated.instructions,
    });
  })
);

/** GET /api/subscriptions/paynow/status/:reference - polling endpoint for the app. */
router.get(
  '/paynow/status/:reference',
  authenticate,
  asyncHandler(async (req, res) => {
    const sub = await subscription.findPendingByReference(req.params.reference);
    const row = sub || (await query(
      'SELECT * FROM subscriptions WHERE provider_reference = $1 AND user_id = $2 ORDER BY created_at DESC LIMIT 1',
      [req.params.reference, req.user.id]
    )).rows[0];
    if (!row) throw new ApiError(404, 'Unknown payment reference.', 'NOT_FOUND');
    if (row.user_id !== req.user.id) throw new ApiError(403, 'This payment belongs to another account.', 'FORBIDDEN');

    let status = row.status;
    if (status === 'pending' && row.provider === 'paynow') {
      // Ask Paynow directly (authoritative poll URL) rather than trusting local state.
      const { rows: evRows } = await query(
        `SELECT payload->>'pollUrl' AS poll_url FROM payment_events
          WHERE provider = 'paynow' AND event_type = 'initiated' AND payload->>'reference' = $1
          ORDER BY created_at DESC LIMIT 1`,
        [req.params.reference]
      );
      const pollUrl = evRows[0]?.poll_url;
      if (pollUrl) {
        const polled = await paynow.pollStatus(pollUrl);
        status = polled.status;
        if (status === 'paid') {
          await subscription.updateSubscriptionStatus(row.id, 'active');
          const expiresAt = await subscription.grantTierStandalone(
            req.user.id,
            'premium',
            row.plan === 'annual' ? 365 : 30
          );
          return res.json({ status, expiresAt });
        }
        await subscription.updateSubscriptionStatus(row.id, status);
      }
    }
    res.json({ status, expiresAt: row.expires_at });
  })
);

/** POST /api/subscriptions/stripe/checkout {plan} - global cards via Stripe Checkout. */
router.post(
  '/stripe/checkout',
  authenticate,
  asyncHandler(async (req, res) => {
    const plan = String(req.body?.plan || '');
    if (!VALID_PLANS.includes(plan)) throw new ApiError(400, 'plan must be "monthly" or "annual".', 'VALIDATION');
    const base = String(req.body?.appOrigin || env.publicApiUrl).replace(/\/$/, '');
    const successUrl = `${base}/subscriptions/stripe/return?ref={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${base}/subscriptions/stripe/cancel`;
    const session = await stripe.createCheckoutSession({ user: req.user, plan, successUrl, cancelUrl });
    await subscription.createPendingSubscription({
      userId: req.user.id,
      plan,
      provider: 'stripe',
      reference: session.id,
      amount: plan === 'annual' ? (await subscription.getPricing()).annual : (await subscription.getPricing()).monthly,
      currency: env.stripe.currency.toUpperCase(),
    });
    res.status(201).json({ sessionId: session.id, url: session.url });
  })
);

/** GET /api/subscriptions/stripe/session/:sessionId - client-side completion poll. */
router.get(
  '/stripe/session/:sessionId',
  authenticate,
  asyncHandler(async (req, res) => {
    const session = await stripe.retrieveSession(req.params.sessionId);
    if (session.paymentStatus === 'paid' && session.metadata.userId === req.user.id) {
      const plan = session.metadata.plan || 'monthly';
      const activated = await subscription.activateSubscription({
        userId: req.user.id,
        plan,
        provider: 'stripe',
        reference: session.id,
        amount: plan === 'annual' ? 79.99 : 9.99,
        currency: env.stripe.currency.toUpperCase(),
      });
      return res.json({ status: 'paid', expiresAt: activated.expiresAt });
    }
    res.json({ status: session.paymentStatus || 'pending' });
  })
);

/** POST /api/subscriptions/store/verify {platform, purchaseToken|receipt, } - Google Play / Apple IAP. */
router.post(
  '/store/verify',
  authenticate,
  asyncHandler(async (req, res) => {
    const platform = String(req.body?.platform || '').toLowerCase();
    const pricing = await subscription.getPricing();
    let verified;
    let plan;
    if (platform === 'android') {
      const purchaseToken = String(req.body?.purchaseToken || '');
      if (!purchaseToken) throw new ApiError(400, 'purchaseToken is required for Android.', 'VALIDATION');
      verified = await store.verifyGooglePurchase(purchaseToken);
      plan = store.planFromProductId(req.body?.productId || verified.productId, pricing);
    } else if (platform === 'ios') {
      const receipt = String(req.body?.receipt || '');
      if (!receipt) throw new ApiError(400, 'receipt is required for iOS.', 'VALIDATION');
      verified = await store.verifyAppleReceipt(receipt);
      plan = store.planFromProductId(req.body?.productId || verified.productId, pricing);
    } else {
      throw new ApiError(400, 'platform must be "android" or "ios".', 'VALIDATION');
    }
    if (!plan) plan = 'monthly';
    const activated = await subscription.activateSubscription({
      userId: req.user.id,
      plan,
      provider: platform === 'android' ? 'google_play' : 'apple',
      reference: req.body?.purchaseToken || req.body?.receipt,
      amount: plan === 'annual' ? pricing.annual : pricing.monthly,
      currency: pricing.currency,
    });
    // Use the store's own expiry when available (real store periods win).
    const expiresAt = verified.expiresAt || activated.expiresAt;
    res.json({ verified: true, tier: 'premium', expiresAt });
  })
);

module.exports = router;
