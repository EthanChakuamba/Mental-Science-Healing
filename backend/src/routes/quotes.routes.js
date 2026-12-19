'use strict';

const express = require('express');
const { query } = require('../config/db');
const { asyncHandler } = require('../middleware/error');

const router = express.Router();

/**
 * GET /api/quotes/daily
 * Free feature: today's fixed quote if the healer pinned one, otherwise a
 * deterministic rotation from the evergreen pool (same quote all day).
 */
router.get(
  '/daily',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT quote_text, author_or_theme FROM daily_quotes
        WHERE display_date = CURRENT_DATE
       UNION ALL
       SELECT quote_text, author_or_theme FROM (
         SELECT quote_text, author_or_theme,
                ROW_NUMBER() OVER (ORDER BY id) AS rn
           FROM daily_quotes WHERE display_date IS NULL
       ) pool
        WHERE rn = (MOD(EXTRACT(DOY FROM CURRENT_DATE)::int - 1, GREATEST((
          SELECT COUNT(*) FROM daily_quotes WHERE display_date IS NULL), 1)) + 1)
       LIMIT 1`
    );
    const quote = rows[0] || null;
    res.json({ quote });
  })
);

module.exports = router;
