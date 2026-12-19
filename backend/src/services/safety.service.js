'use strict';

const { query } = require('../config/db');
const { computeBmi, BMI_SAFETY_FLOOR } = require('../utils/vitality');

const FLAG_MESSAGES = {
  is_pregnant: 'You flagged pregnancy. Fasting timers are locked and pregnancy-unsafe herbs are hidden.',
  is_breastfeeding: 'You flagged breastfeeding. Fasting timers are locked and herbs with insufficient safety data are hidden.',
  has_bp_issue: 'You flagged a blood pressure or heart condition. Blood-pressure-unsafe herbs (e.g. licorice) are blocked and intense fasting is locked.',
  has_diabetes: 'You flagged blood sugar regulation issues. Long water fasts are locked; your rhythm emphasises steady ripe-fruit nourishment.',
  has_kidney_liver_issue: 'You flagged a kidney or liver condition. Diuretic and purgative herbs are blocked; please involve your doctor in any cleanse.',
  on_medication: 'You flagged prescription medication. Medication-interacting herbs are blocked; cleansing herbs can change how medicines work.',
  eating_disorder_history: 'You flagged an eating disorder history. All fasting and weight-loss framing is locked; the app focuses on gentle nourishment and mental stillness.',
};

const TAG_TO_FLAG = {
  avoid_if_pregnant: ['is_pregnant', 'is_breastfeeding'],
  avoid_if_hypertension: ['has_bp_issue'],
  avoid_if_diabetes: ['has_diabetes'],
  avoid_if_kidney_liver: ['has_kidney_liver_issue'],
  avoid_if_medicated: ['on_medication'],
};

async function getFlags(userId) {
  const { rows } = await query('SELECT * FROM user_health_flags WHERE user_id = $1', [userId]);
  return (
    rows[0] || {
      user_id: userId,
      is_pregnant: false,
      is_breastfeeding: false,
      has_bp_issue: false,
      has_diabetes: false,
      has_kidney_liver_issue: false,
      on_medication: false,
      eating_disorder_history: false,
      medical_notice_ack: false,
    }
  );
}

/** Conflicts between one herb's contraindication tags and the user's flags. */
function conflictsForHerb(herb, flags) {
  const tags = herb.contraindication_tags || [];
  const conflicts = [];
  for (const tag of tags) {
    const flagNames = TAG_TO_FLAG[tag] || [];
    for (const flagName of flagNames) {
      if (flags[flagName]) {
        conflicts.push({ tag, flag: flagName, message: FLAG_MESSAGES[flagName] });
        break;
      }
    }
  }
  return conflicts;
}

/** General safety summary for the user (used by the Safety Checker screen). */
function generalAdvisories(flags) {
  const advisories = [];
  for (const flagName of Object.keys(FLAG_MESSAGES)) {
    if (flags[flagName]) advisories.push({ flag: flagName, message: FLAG_MESSAGES[flagName] });
  }
  return advisories;
}

/**
 * Decide Gentle Nourishment Mode from triage answers.
 * Any "Yes" flag, or starting BMI <= 18.5, locks gentle mode.
 */
function evaluateTriage({ flags, weightKg, heightCm }) {
  const anyFlag = Object.values(flags).some(Boolean);
  const bmi = computeBmi(weightKg, heightCm);
  const underweight = bmi !== null && bmi <= BMI_SAFETY_FLOOR;
  return {
    isGentleMode: anyFlag || underweight,
    bmi,
    underweight,
    canChooseTier: !anyFlag && !underweight,
    reasons: generalAdvisories(flags),
  };
}

module.exports = { getFlags, conflictsForHerb, generalAdvisories, evaluateTriage, FLAG_MESSAGES, TAG_TO_FLAG };
