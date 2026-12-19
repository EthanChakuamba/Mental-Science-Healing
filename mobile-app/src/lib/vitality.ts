/**
 * Client mirror of the Vitality Engine (V = P - O) so the UI can compute and
 * preview instantly; the backend remains the source of truth for stored logs.
 *
 * P = 100 (fixed). Structural obstruction: BMI > 23.5 adds 2.5 per unit above
 * 23.5, capped at 40. Daily obstruction: three evening sliders 0-10 each (0-30).
 * V = 100 - (bmiObstruction + dailyObstruction). Safety floor: BMI <= 18.5
 * switches to Maintenance & Rebuilding Mode.
 */

export const BMI_CLEAR_CEILING = 23.5;
export const BMI_SAFETY_FLOOR = 18.5;
export const BMI_POINTS_PER_UNIT = 2.5;
export const BMI_OBSTRUCTION_CAP = 40;

export function computeBmi(weightKg: number, heightCm: number): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 100) / 100;
}

export function bmiObstruction(bmi: number | null): number {
  if (bmi === null || bmi <= BMI_CLEAR_CEILING) return 0;
  return Math.round(Math.min(BMI_OBSTRUCTION_CAP, (bmi - BMI_CLEAR_CEILING) * BMI_POINTS_PER_UNIT) * 100) / 100;
}

export function clampScore(v: number): number {
  return Math.max(0, Math.min(10, Math.round(v)));
}

export function dailyObstruction(bloating: number, fog: number, mucus: number): number {
  return clampScore(bloating) + clampScore(fog) + clampScore(mucus);
}

export function computeVitality(params: {
  bmi: number | null;
  bloating?: number | null;
  fog?: number | null;
  mucus?: number | null;
}): { vitality: number; bmiObstruction: number; dailyObstruction: number; mode: 'cleansing' | 'maintenance' } {
  const oBmi = bmiObstruction(params.bmi);
  const oDaily = dailyObstruction(params.bloating ?? 0, params.fog ?? 0, params.mucus ?? 0);
  return {
    vitality: Math.max(0, Math.min(100, Math.round((100 - (oBmi + oDaily)) * 100) / 100)),
    bmiObstruction: oBmi,
    dailyObstruction: oDaily,
    mode: params.bmi !== null && params.bmi <= BMI_SAFETY_FLOOR ? 'maintenance' : 'cleansing',
  };
}

export const MILESTONES = [
  { key: 'loosening', label: 'Loosening', description: 'First structural shift - Vitality reached 60.', threshold: 60 },
  { key: 'sweeping', label: 'Sweeping', description: 'The sweep is underway - Vitality reached 70.', threshold: 70 },
  { key: 'lightening', label: 'Lightening', description: 'You feel lighter than your past - Vitality reached 80.', threshold: 80 },
  { key: 'aligned_vitality', label: 'Aligned Vitality', description: 'Full alignment - Vitality reached 90.', threshold: 90 },
] as const;
