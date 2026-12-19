'use strict';

/**
 * Vitality Engine - exact implementation of V = P - O.
 *
 * P (Power) is a fixed constant of 100.
 * Structural obstruction (0-40): BMI above 23.5 adds 2.5 points per 1.0 BMI
 *   unit above 23.5, capped at 40. BMI <= 23.5 contributes 0.
 * Daily functional obstruction (0-30): evening sliders - bloating (0-10),
 *   fog (0-10), mucus/tongue coating (0-10).
 * V = 100 - (bmiObstruction + dailyObstruction), clamped to 0..100.
 *
 * Medical safety floor: BMI <= 18.5 switches the dashboard to
 * Maintenance & Rebuilding Mode (no weight-loss framing).
 */

const POWER = 100;
const BMI_CLEAR_CEILING = 23.5;
const BMI_POINTS_PER_UNIT = 2.5;
const BMI_OBSTRUCTION_CAP = 40;
const BMI_SAFETY_FLOOR = 18.5;

function computeBmi(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const heightM = h / 100;
  return Math.round((w / (heightM * heightM)) * 100) / 100;
}

function bmiObstruction(bmi) {
  if (bmi === null || bmi === undefined) return 0;
  if (bmi <= BMI_CLEAR_CEILING) return 0;
  const raw = (bmi - BMI_CLEAR_CEILING) * BMI_POINTS_PER_UNIT;
  return Math.round(Math.min(BMI_OBSTRUCTION_CAP, raw) * 100) / 100;
}

function clampScore(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(10, Math.round(n)));
}

function dailyObstruction(bloating, fog, mucus) {
  return clampScore(bloating) + clampScore(fog) + clampScore(mucus);
}

/** @returns {{vitality, bmiObstruction, dailyObstruction, bmi, mode}} */
function computeVitality({ weightKg = null, heightCm = null, bloating = 0, fog = 0, mucus = 0, bmiOverride = null }) {
  const bmi = bmiOverride !== null ? bmiOverride : computeBmi(weightKg, heightCm);
  const oBmi = bmiObstruction(bmi);
  const oDaily = dailyObstruction(bloating, fog, mucus);
  const vitality = Math.max(0, Math.min(POWER, Math.round((POWER - (oBmi + oDaily)) * 100) / 100));
  let mode = 'cleansing';
  if (bmi !== null && bmi <= BMI_SAFETY_FLOOR) mode = 'maintenance';
  return {
    vitality,
    bmiObstruction: oBmi,
    dailyObstruction: oDaily,
    bmi,
    mode,
  };
}

const MILESTONES = [
  { key: 'loosening', label: 'Loosening', description: 'First structural shift - Vitality reached 60.', threshold: 60 },
  { key: 'sweeping', label: 'Sweeping', description: 'The sweep is underway - Vitality reached 70.', threshold: 70 },
  { key: 'lightening', label: 'Lightening', description: 'You feel lighter than your past - Vitality reached 80.', threshold: 80 },
  { key: 'aligned_vitality', label: 'Aligned Vitality', description: 'Full alignment - Vitality reached 90.', threshold: 90 },
];

module.exports = {
  POWER,
  BMI_CLEAR_CEILING,
  BMI_OBSTRUCTION_CAP,
  BMI_SAFETY_FLOOR,
  computeBmi,
  bmiObstruction,
  dailyObstruction,
  computeVitality,
  MILESTONES,
};
