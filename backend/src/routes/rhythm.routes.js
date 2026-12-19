'use strict';

const express = require('express');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');
const rhythm = require('../services/rhythm.service');

const router = express.Router();
router.use(authenticate);

/** GET /api/rhythm/config - window definitions + live herb recommendations. */
router.get(
  '/config',
  asyncHandler(async (req, res) => {
    res.json(await rhythm.getRhythmConfig());
  })
);

/** GET /api/rhythm/today - the Home dashboard payload for the current day. */
router.get(
  '/today',
  asyncHandler(async (req, res) => {
    res.json(await rhythm.getToday(req.user.id));
  })
);

/** POST /api/rhythm/log {action} - one-tap logging, idempotent per day. */
router.post(
  '/log',
  asyncHandler(async (req, res) => {
    const action = String(req.body?.action || '');
    if (!['morning_tea', 'midday_fruit', 'evening_salad', 'evening_stillness'].includes(action)) {
      throw Object.assign(new Error('action must be one of: morning_tea, midday_fruit, evening_salad, evening_stillness'), {
        statusCode: 400,
        code: 'VALIDATION',
        expose: true,
      });
    }
    const result = await rhythm.logAction(req.user.id, action);
    res.json({ ok: true, action, ...result });
  })
);

/** POST /api/rhythm/water - increment the hydration counter. */
router.post(
  '/water',
  asyncHandler(async (req, res) => {
    res.json({ ok: true, ...(await rhythm.addWaterCup(req.user.id)) });
  })
);

/** GET /api/rhythm/hydration */
router.get(
  '/hydration',
  asyncHandler(async (req, res) => {
    const { query } = require('../config/db');
    const { rows } = await query('SELECT cups FROM hydration_logs WHERE user_id = $1 AND date = CURRENT_DATE', [req.user.id]);
    const goal = Number(await rhythm.getSetting('hydration_goal_cups', 8)) || 8;
    res.json({ cups: rows[0]?.cups || 0, goal });
  })
);

module.exports = router;
