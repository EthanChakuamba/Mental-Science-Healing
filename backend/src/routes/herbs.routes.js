'use strict';

const express = require('express');
const { query } = require('../config/db');
const { authenticate, requireTier } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');
const { getFlags, conflictsForHerb, generalAdvisories } = require('../services/safety.service');
const { getSetting } = require('../services/rhythm.service');
const { tierAtLeast } = require('../utils/tiers');

const router = express.Router();
router.use(authenticate);

const PUBLIC_FIELDS = `id, lookup_code, common_name, botanical_name, category, contraindication_tags, is_purgative, required_tier`;

/** GET /api/herbs - the dispensary index. Purgatives are hidden in Gentle Mode. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const gentle = req.user.is_gentle_mode;
    const { rows } = await query(
      `SELECT ${PUBLIC_FIELDS} FROM herbs
        WHERE is_active = TRUE ${gentle ? 'AND is_purgative = FALSE' : ''}
        ORDER BY category, common_name`
    );
    const unlocked = tierAtLeast(req.user.access_tier, req.user.tier_expiry_date, 'herb_buyer');
    res.json({
      lockedForUser: !unlocked,
      herbs: rows.map((h) => ({
        ...h,
        locked: !unlocked && h.required_tier !== 'free',
        isPurgative: h.is_purgative,
      })),
    });
  })
);

/** GET /api/herbs/safety/check - the personalized Safety Checker. */
router.get(
  '/safety/check',
  asyncHandler(async (req, res) => {
    const flags = await getFlags(req.user.id);
    res.json({
      isGentleMode: Boolean(req.user.is_gentle_mode),
      advisories: generalAdvisories(flags),
      medicalNotice: await getSetting('medical_notice', 'This app offers traditional wellness practices, not medical treatment.'),
      gentleNotice: await getSetting('gentle_mode_notice', 'Gentle Nourishment Mode is active for your safety.'),
    });
  })
);

/** GET /api/herbs/:id - full profile, unlocked from Herb Buyer tier. */
router.get(
  '/:id',
  requireTier('herb_buyer'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT id, lookup_code, common_name, botanical_name, category, description, benefits,
              prep_instructions, dosage, contraindication_tags, is_purgative, required_tier
         FROM herbs WHERE id = $1 AND is_active = TRUE`,
      [req.params.id]
    );
    const herb = rows[0];
    if (!herb) throw new ApiError(404, 'Herb not found.', 'NOT_FOUND');
    if (herb.is_purgative && req.user.is_gentle_mode) {
      // Hidden entirely in Gentle Nourishment Mode.
      throw new ApiError(404, 'Herb not found.', 'NOT_FOUND');
    }
    const flags = await getFlags(req.user.id);
    const conflicts = conflictsForHerb(herb, flags);
    res.json({
      ...herb,
      isPurgative: herb.is_purgative,
      conflicts,
      hasConflictWarning: conflicts.length > 0,
      disclaimer: 'Traditional wellness information, not medical advice. Consult a qualified healthcare professional before use.',
    });
  })
);

module.exports = router;
