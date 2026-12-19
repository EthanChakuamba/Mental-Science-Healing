'use strict';

const path = require('path');
const express = require('express');
const { query } = require('../config/db');
const env = require('../config/env');
const { authenticate, requireTier } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');
const { tierAtLeast } = require('../utils/tiers');
const jwt = require('../utils/jwt');

const router = express.Router();
router.use(authenticate);

function serializeLesson(row, unlocked) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    durationSec: row.duration_sec,
    coverUrl: row.cover_url,
    requiredTier: row.required_tier,
    sortOrder: row.sort_order,
    locked: !unlocked && row.required_tier !== 'free',
    // Only include the actual media/transcript when the tier allows it.
    audioUrl: unlocked || row.required_tier === 'free' ? row.audio_url : null,
    transcript: unlocked || row.required_tier === 'free' ? row.transcript : null,
    canDownloadOffline: unlocked && row.required_tier === 'premium',
  };
}

/** GET /api/audio - the Mental Science & Meditative Audio Studio index. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const unlocked = tierAtLeast(req.user.access_tier, req.user.tier_expiry_date, 'premium');
    const { rows } = await query(
      `SELECT * FROM audio_lessons WHERE is_active = TRUE ORDER BY sort_order, title`
    );
    res.json({ unlocked, lessons: rows.map((r) => serializeLesson(r, unlocked)) });
  })
);

/** GET /api/audio/:id */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM audio_lessons WHERE id = $1 AND is_active = TRUE', [req.params.id]);
    const row = rows[0];
    if (!row) throw new ApiError(404, 'Audio lesson not found.', 'NOT_FOUND');
    const unlocked = tierAtLeast(req.user.access_tier, req.user.tier_expiry_date, row.required_tier === 'free' ? 'free' : row.required_tier);
    if (!unlocked) {
      throw new ApiError(403, 'This audio requires a higher tier.', 'TIER_REQUIRED', { requiredTier: row.required_tier });
    }
    res.json(serializeLesson(row, true));
  })
);

/**
 * GET /api/audio/:id/stream-url
 * Issues a short-lived signed media URL so the <audio>/player can stream the
 * protected MP3 without sending the bearer token itself.
 */
router.get(
  '/:id/stream-url',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM audio_lessons WHERE id = $1 AND is_active = TRUE', [req.params.id]);
    const row = rows[0];
    if (!row) throw new ApiError(404, 'Audio lesson not found.', 'NOT_FOUND');
    const unlocked = tierAtLeast(req.user.access_tier, req.user.tier_expiry_date, row.required_tier === 'free' ? 'free' : row.required_tier);
    if (!unlocked) {
      throw new ApiError(403, 'This audio requires a higher tier.', 'TIER_REQUIRED', { requiredTier: row.required_tier });
    }
    const file = path.basename(row.audio_url);
    const ttlSeconds = Math.floor(
      (typeof env.mediaTokenTtl === 'number'
        ? env.mediaTokenTtl
        : 2 * 60 * 60) // default: 2 hours
    );
    const token = jwt.sign({ type: 'media', file, sub: req.user.id }, env.mediaTokenSecret, env.mediaTokenTtl);
    const base = env.publicApiUrl.replace(/\/$/, '');
    res.json({
      url: `${base}/media/audio/${encodeURIComponent(file)}?token=${encodeURIComponent(token)}`,
      expiresIn: ttlSeconds,
    });
  })
);

/** GET /api/audio/:id/download-url - offline MP3 download (Inner Circle only). */
router.get(
  '/:id/download-url',
  requireTier('premium'),
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM audio_lessons WHERE id = $1 AND is_active = TRUE', [req.params.id]);
    const row = rows[0];
    if (!row) throw new ApiError(404, 'Audio lesson not found.', 'NOT_FOUND');
    const file = path.basename(row.audio_url);
    // 24h token so downloads keep working across a day of offline use.
    const token = jwt.sign({ type: 'media', file, sub: req.user.id }, env.mediaTokenSecret, '24h');
    const base = env.publicApiUrl.replace(/\/$/, '');
    res.json({
      url: `${base}/media/audio/${encodeURIComponent(file)}?token=${encodeURIComponent(token)}`,
      expiresIn: 24 * 60 * 60,
    });
  })
);

module.exports = router;
