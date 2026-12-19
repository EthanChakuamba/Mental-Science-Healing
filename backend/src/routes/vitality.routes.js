'use strict';

const express = require('express');
const { authenticate, requireTier } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');
const vitality = require('../services/vitality.service');

const router = express.Router();
router.use(authenticate);
// V = P - O tracking is unlocked from the Herb Buyer tier upwards (paywall matrix).
router.use(requireTier('herb_buyer'));

/** GET /api/vitality/summary */
router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    res.json(await vitality.getSummary(req.user.id));
  })
);

/** POST /api/vitality/log {weightKg?, bloating?, fog?, mucus?, date?} */
router.post(
  '/log',
  asyncHandler(async (req, res) => {
    const clamp = (v) => (v === null || v === undefined ? null : Math.max(0, Math.min(10, Number(v))));
    const bloating = clamp(req.body?.bloating);
    const fog = clamp(req.body?.fog);
    const mucus = clamp(req.body?.mucus);
    let weightKg = null;
    if (req.body?.weightKg !== undefined && req.body?.weightKg !== null && req.body?.weightKg !== '') {
      const w = Number(req.body.weightKg);
      if (!Number.isFinite(w) || w < 25 || w > 400) {
        throw new ApiError(400, 'Weight must be between 25 and 400 kg.', 'VALIDATION');
      }
      weightKg = w;
    }
    if (req.body?.weightLbs !== undefined && req.body?.weightLbs !== null && req.body?.weightLbs !== '') {
      const lbs = Number(req.body.weightLbs);
      if (!Number.isFinite(lbs) || lbs < 55 || lbs > 880) {
        throw new ApiError(400, 'Weight must be between 55 and 880 lbs.', 'VALIDATION');
      }
      weightKg = Math.round(lbs * 0.45359237 * 10) / 10;
    }
    let date = null;
    if (req.body?.date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(req.body.date))) {
        throw new ApiError(400, 'date must be YYYY-MM-DD.', 'VALIDATION');
      }
      date = String(req.body.date);
    }
    const result = await vitality.upsertLog(req.user.id, { date, weightKg, bloating, fog, mucus });
    if (!result) throw new ApiError(404, 'Account not found.', 'USER_NOT_FOUND');
    res.json(result);
  })
);

/** GET /api/vitality/logs?days=30 */
router.get(
  '/logs',
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    res.json({ days: Math.max(7, Math.min(365, days)), logs: await vitality.getHistory(req.user.id, days) });
  })
);

/** GET /api/vitality/milestones */
router.get(
  '/milestones',
  asyncHandler(async (req, res) => {
    const summary = await vitality.getSummary(req.user.id);
    res.json({ milestones: summary.milestones });
  })
);

/** GET /api/vitality/insights - advanced analytics (Inner Circle). */
router.get(
  '/insights',
  requireTier('premium'),
  asyncHandler(async (req, res) => {
    res.json(await vitality.getInsights(req.user.id));
  })
);

module.exports = router;
