import type { HealthFlags } from './api';

/**
 * Client mirror of the backend safety checker: maps an herb's contraindication
 * tags to the user's onboarding flags to render the pulsing warning banner
 * even when the profile is cached offline.
 */

export const TAG_TO_FLAG: Record<string, (keyof HealthFlags)[]> = {
  avoid_if_pregnant: ['is_pregnant', 'is_breastfeeding'],
  avoid_if_hypertension: ['has_bp_issue'],
  avoid_if_diabetes: ['has_diabetes'],
  avoid_if_kidney_liver: ['has_kidney_liver_issue'],
  avoid_if_medicated: ['on_medicated' as any, 'on_medication'],
};

const FLAG_LABELS: Record<string, string> = {
  is_pregnant: 'pregnancy',
  is_breastfeeding: 'breastfeeding',
  has_bp_issue: 'a blood pressure or heart condition',
  has_diabetes: 'blood sugar regulation issues',
  has_kidney_liver_issue: 'a kidney or liver condition',
  on_medication: 'prescription medication',
};

export function herbConflicts(tags: string[] | undefined, flags: HealthFlags | null | undefined) {
  if (!tags || !flags) return [] as { tag: string; message: string }[];
  const out: { tag: string; message: string }[] = [];
  for (const tag of tags) {
    for (const flag of TAG_TO_FLAG[tag] || []) {
      if ((flags as any)[flag]) {
        out.push({ tag, message: `This herb is not advised with ${FLAG_LABELS[flag] || flag.replace(/_/g, ' ')}.` });
        break;
      }
    }
  }
  return out;
}

export function anyFlagSet(flags: HealthFlags | null | undefined): boolean {
  if (!flags) return false;
  return Object.entries(flags).some(([k, v]) => k !== 'medical_notice_ack' && Boolean(v));
}
