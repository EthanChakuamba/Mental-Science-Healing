'use strict';

const express = require('express');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/error');
const { getFlags, evaluateTriage, generalAdvisories } = require('../services/safety.service');
const { getSetting } = require('../services/rhythm.service');

const router = express.Router();

const FLAG_KEYS = [
  'is_pregnant',
  'is_breastfeeding',
  'has_bp_issue',
  'has_diabetes',
  'has_kidney_liver_issue',
  'on_medication',
  'eating_disorder_history',
];

function parseHeightCm(body) {
  if (body.heightCm !== undefined && body.heightCm !== null && body.heightCm !== '') {
    const cm = Number(body.heightCm);
    if (!Number.isFinite(cm) || cm < 80 || cm > 250) {
      throw new ApiError(400, 'Height in centimetres must be between 80 and 250.', 'VALIDATION');
    }
    return cm;
  }
  if (body.heightFt !== undefined && body.heightIn !== undefined) {
    const ft = Number(body.heightFt);
    const inch = Number(body.heightIn);
    if (!Number.isFinite(ft) || ft < 2 || ft > 8 || !Number.isFinite(inch) || inch < 0 || inch >= 12) {
      throw new ApiError(400, 'Provide height as feet (2-8) and inches (0-11).', 'VALIDATION');
    }
    return Math.round((ft * 12 + inch) * 2.54 * 10) / 10;
  }
  throw new ApiError(400, 'Height is required (cm, or ft/in).', 'VALIDATION');
}

function parseWeightKg(body) {
  if (body.weightKg !== undefined && body.weightKg !== null && body.weightKg !== '') {
    const kg = Number(body.weightKg);
    if (!Number.isFinite(kg) || kg < 25 || kg > 400) {
      throw new ApiError(400, 'Weight in kilograms must be between 25 and 400.', 'VALIDATION');
    }
    return kg;
  }
  if (body.weightLbs !== undefined && body.weightLbs !== null && body.weightLbs !== '') {
    const lbs = Number(body.weightLbs);
    if (!Number.isFinite(lbs) || lbs < 55 || lbs > 880) {
      throw new ApiError(400, 'Weight in pounds must be between 55 and 880.', 'VALIDATION');
    }
    return Math.round(lbs * 0.45359237 * 10) / 10;
  }
  throw new ApiError(400, 'Starting weight is required (kg, or lbs).', 'VALIDATION');
}

/**
 * POST /api/onboarding/triage
 * The mandatory safety gate. Applies the automated safety rule:
 * ANY "Yes" flag or starting BMI <= 18.5 => Gentle Nourishment Mode,
 * protocol tier selection is withheld, medical notice is surfaced.
 */
router.post(
  '/triage',
  authenticate,
  asyncHandler(async (req, res) => {
    const name = req.body?.name ? String(req.body.name).trim() : null;
    const age = Number(req.body?.age);
    if (!Number.isFinite(age) || age < 13 || age > 120) {
      throw new ApiError(400, 'Age must be between 13 and 120.', 'VALIDATION');
    }
    const flagsIn = req.body?.flags || {};
    const flags = {};
    for (const key of FLAG_KEYS) flags[key] = Boolean(flagsIn[key]);

    const heightCm = parseHeightCm(req.body);
    const weightKg = parseWeightKg(req.body);

    const evaluation = evaluateTriage({ flags, weightKg, heightCm });

    await query(
      `UPDATE users
          SET name = COALESCE(NULLIF($2, ''), name),
              age = $3,
              height_cm = $4,
              starting_weight_kg = COALESCE(starting_weight_kg, $5),
              current_weight_kg = $5,
              is_gentle_mode = $6,
              updated_at = now()
        WHERE id = $1`,
      [req.user.id, name, Math.round(age), heightCm, weightKg, evaluation.isGentleMode]
    );

    await query(
      `INSERT INTO user_health_flags
         (user_id, is_pregnant, is_breastfeeding, has_bp_issue, has_diabetes,
          has_kidney_liver_issue, on_medication, eating_disorder_history, medical_notice_ack)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (user_id) DO UPDATE SET
         is_pregnant = EXCLUDED.is_pregnant,
         is_breastfeeding = EXCLUDED.is_breastfeeding,
         has_bp_issue = EXCLUDED.has_bp_issue,
         has_diabetes = EXCLUDED.has_diabetes,
         has_kidney_liver_issue = EXCLUDED.has_kidney_liver_issue,
         on_medication = EXCLUDED.on_medication,
         eating_disorder_history = EXCLUDED.eating_disorder_history,
         medical_notice_ack = EXCLUDED.medical_notice_ack,
         updated_at = now()`,
      [req.user.id, ...FLAG_KEYS.map((k) => flags[k]), Boolean(req.body?.acknowledgedMedicalNotice)]
    );

    const notice = evaluation.isGentleMode
      ? await getSetting('gentle_mode_notice', 'Gentle Nourishment Mode is active for your safety.')
      : await getSetting('medical_notice', 'This app offers traditional wellness practices, not medical treatment.');

    res.json({
      isGentleMode: evaluation.isGentleMode,
      canChooseTier: evaluation.canChooseTier,
      bmi: evaluation.bmi,
      advisories: evaluation.reasons.length ? evaluation.reasons : generalAdvisories(flags),
      notice,
      nextStep: evaluation.canChooseTier ? 'protocol' : 'gentle-mode',
    });
  })
);

/**
 * POST /api/onboarding/protocol {protocolLevel: 1|2|3}
 * Only reachable when all safety flags are "No" and BMI > 18.5.
 */
router.post(
  '/protocol',
  authenticate,
  asyncHandler(async (req, res) => {
    const flags = await getFlags(req.user.id);
    const anyFlag = FLAG_KEYS.some((k) => flags[k]);
    if (req.user.is_gentle_mode || anyFlag) {
      throw new ApiError(403, 'Protocol tiers are not available in Gentle Nourishment Mode. Your plan is already configured for your safety.', 'GENTLE_MODE');
    }
    const level = Number(req.body?.protocolLevel);
    if (![1, 2, 3].includes(level)) {
      throw new ApiError(400, 'protocolLevel must be 1 (Gentle Transition), 2 (Active Cleansing) or 3 (Deep Reset).', 'VALIDATION');
    }
    await query('UPDATE users SET protocol_level = $2, updated_at = now() WHERE id = $1', [req.user.id, level]);
    const labels = {
      1: 'Gentle Transition - gradual removal of heavy starches and processed foods.',
      2: 'Active Cleansing - the standard daily rhythm.',
      3: 'Deep Reset - strict adherence for experienced users.',
    };
    res.json({ protocolLevel: level, description: labels[level] });
  })
);

/** GET /api/onboarding/status - what step is the user on? */
router.get(
  '/status',
  authenticate,
  asyncHandler(async (req, res) => {
    const flags = await getFlags(req.user.id);
    const anyFlag = FLAG_KEYS.some((k) => flags[k]);
    res.json({
      hasTriage: Boolean(req.user.height_cm && req.user.age),
      isGentleMode: Boolean(req.user.is_gentle_mode),
      canChooseTier: !anyFlag && !req.user.is_gentle_mode && req.user.height_cm,
      protocolLevel: req.user.protocol_level,
      advisories: generalAdvisories(flags),
    });
  })
);

module.exports = router;
