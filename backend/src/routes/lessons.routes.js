'use strict';

const express = require('express');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');
const { tierAtLeast } = require('../utils/tiers');

const router = express.Router();
router.use(authenticate);

/** GET /api/lessons - written lessons; body unlocks with the tier. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT id, title, slug, summary, body, required_tier FROM written_lessons
        WHERE is_active = TRUE ORDER BY sort_order, title`
    );
    const lessons = rows.map((row) => {
      const unlocked = tierAtLeast(req.user.access_tier, req.user.tier_expiry_date, row.required_tier);
      return {
        id: row.id,
        title: row.title,
        slug: row.slug,
        summary: row.summary,
        requiredTier: row.required_tier,
        locked: !unlocked,
        body: unlocked ? row.body : null,
      };
    });
    res.json({ lessons });
  })
);

module.exports = router;
