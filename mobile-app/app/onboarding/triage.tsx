import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import AnimatedToggle from '../../src/components/AnimatedToggle';
import PrimaryButton from '../../src/components/PrimaryButton';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { useAuth } from '../../src/stores/auth';
import { onboardingApi, type HealthFlags } from '../../src/lib/api';
import { computeBmi } from '../../src/lib/vitality';

type Unit = 'metric' | 'imperial';

const FLAG_QUESTIONS: { key: keyof HealthFlags; label: string }[] = [
  { key: 'is_pregnant', label: '1. Are you pregnant or breastfeeding?' },
  { key: 'has_bp_issue', label: '2. Do you have high/low blood pressure or a heart condition?' },
  { key: 'has_diabetes', label: '3. Do you have diabetes or blood sugar regulation issues?' },
  { key: 'has_kidney_liver_issue', label: '4. Do you have a kidney or liver condition?' },
  { key: 'on_medication', label: '5. Are you currently taking prescription medications?' },
  { key: 'eating_disorder_history', label: '6. Do you have a history of eating disorders or severe underweight?' },
];

/**
 * Mandatory Health Safety Triage Gate.
 * ANY "Yes" (or BMI <= 18.5) locks Gentle Nourishment Mode server-side.
 */
export default function TriageScreen() {
  const user = useAuth((s) => s.user);
  const setHealthFlags = useAuth((s) => s.setHealthFlags);
  const updateUser = useAuth((s) => s.updateUser);

  const [name, setName] = useState(user?.name ?? '');
  const [age, setAge] = useState('');
  const [unit, setUnit] = useState<Unit>('metric');
  const [heightCm, setHeightCm] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [weightLbs, setWeightLbs] = useState('');
  const [flags, setFlags] = useState<HealthFlags>({
    is_pregnant: false,
    is_breastfeeding: false,
    has_bp_issue: false,
    has_diabetes: false,
    has_kidney_liver_issue: false,
    on_medication: false,
    eating_disorder_history: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const bmiPreview = useMemo(() => {
    const hCm = unit === 'metric' ? Number(heightCm) : Math.round((Number(heightFt) * 12 + Number(heightIn)) * 2.54);
    const wKg = unit === 'metric' ? Number(weightKg) : Number(weightLbs) * 0.45359237;
    if (!hCm || !wKg) return null;
    return computeBmi(wKg, hCm);
  }, [unit, heightCm, heightFt, heightIn, weightKg, weightLbs]);

  const anyYes = Object.values(flags).some(Boolean);
  const gentlePreview = anyYes || (bmiPreview !== null && bmiPreview <= 18.5);

  const submit = async () => {
    setError('');
    const ageNum = Number(age);
    if (!Number.isFinite(ageNum) || ageNum < 13 || ageNum > 120) {
      setError('Please enter your age (13-120).');
      return;
    }
    if (unit === 'metric' && (!Number(heightCm) || !Number(weightKg))) {
      setError('Please enter your height (cm) and starting weight (kg).');
      return;
    }
    if (unit === 'imperial' && (!Number(heightFt) || (!weightLbs && weightLbs !== '0'))) {
      setError('Please enter your height (ft/in) and starting weight (lbs).');
      return;
    }
    setBusy(true);
    try {
      const body = {
        name: name.trim() || undefined,
        age: ageNum,
        ...(unit === 'metric'
          ? { heightCm: Number(heightCm), weightKg: Number(weightKg) }
          : { heightFt: Number(heightFt), heightIn: Number(heightIn) || 0, weightLbs: Number(weightLbs) }),
        flags,
        acknowledgedMedicalNotice: true,
      };
      const result = await onboardingApi.triage(body as any);
      setHealthFlags(flags);
      updateUser({
        heightCm: unit === 'metric' ? Number(heightCm) : Math.round((Number(heightFt) * 12 + Number(heightIn)) * 2.54),
        ...(unit === 'metric' ? { startingWeightKg: Number(weightKg) } : {}),
      });
      if (result.canChooseTier) {
        router.push('/onboarding/tier');
      } else {
        router.push('/onboarding/gentle-locked');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <MotiView from={{ opacity: 0, translateY: -6 }} animate={{ opacity: 1, translateY: 0 }}>
        <Text style={styles.headline}>Before stepping onto the path, let's ensure your journey is safe.</Text>
        <Text style={styles.sub}>
          Honest answers unlock the right protocol - and quietly lock away anything unsafe for you.
        </Text>
      </MotiView>

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      <View style={styles.grid2}>
        <View style={styles.field}>
          <Text style={styles.label}>Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={COLORS.muted} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Age</Text>
          <TextInput style={styles.input} value={age} onChangeText={setAge} placeholder="34" placeholderTextColor={COLORS.muted} keyboardType="number-pad" />
        </View>
      </View>

      <View style={styles.unitRow}>
        {(['metric', 'imperial'] as Unit[]).map((u) => (
          <Pressable key={u} onPress={() => setUnit(u)} style={[styles.unitBtn, unit === u && styles.unitBtnActive]} accessibilityRole="button">
            <Text style={[styles.unitText, unit === u && styles.unitTextActive]}>{u === 'metric' ? 'cm / kg' : 'ft/in / lbs'}</Text>
          </Pressable>
        ))}
      </View>

      {unit === 'metric' ? (
        <View style={styles.grid2}>
          <View style={styles.field}>
            <Text style={styles.label}>Height (cm)</Text>
            <TextInput style={styles.input} value={heightCm} onChangeText={setHeightCm} placeholder="172" placeholderTextColor={COLORS.muted} keyboardType="decimal-pad" />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Starting weight (kg)</Text>
            <TextInput style={styles.input} value={weightKg} onChangeText={setWeightKg} placeholder="78" placeholderTextColor={COLORS.muted} keyboardType="decimal-pad" />
          </View>
        </View>
      ) : (
        <View style={styles.grid3}>
          <View style={styles.field}>
            <Text style={styles.label}>Height (ft)</Text>
            <TextInput style={styles.input} value={heightFt} onChangeText={setHeightFt} placeholder="5" placeholderTextColor={COLORS.muted} keyboardType="number-pad" />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Height (in)</Text>
            <TextInput style={styles.input} value={heightIn} onChangeText={setHeightIn} placeholder="8" placeholderTextColor={COLORS.muted} keyboardType="number-pad" />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Weight (lbs)</Text>
            <TextInput style={styles.input} value={weightLbs} onChangeText={setWeightLbs} placeholder="170" placeholderTextColor={COLORS.muted} keyboardType="decimal-pad" />
          </View>
        </View>
      )}

      {bmiPreview !== null && (
        <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }} style={styles.bmiChip}>
          <Text style={styles.bmiText}>
            Starting BMI: <Text style={styles.bmiValue}>{bmiPreview.toFixed(1)}</Text>
            {bmiPreview <= 18.5 ? ' - below the safe floor for cleansing' : bmiPreview <= 23.5 ? ' - in the clear range' : ' - above the clear range'}
          </Text>
        </MotiView>
      )}

      <Text style={styles.sectionTitle}>Safety check - answer each honestly</Text>
      {FLAG_QUESTIONS.map((q) => (
        <AnimatedToggle
          key={q.key}
          label={q.label}
          value={Boolean(flags[q.key])}
          onChange={(v) => setFlags((f) => ({ ...f, [q.key]: v }))}
        />
      ))}

      {gentlePreview && (
        <MotiView from={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring' }} style={styles.gentleNotice}>
          <Ionicons name="shield-checkmark" size={18} color={COLORS.forest} />
          <Text style={styles.gentleNoticeText}>
            Gentle Nourishment Mode will be enabled for your safety: fasting timers locked, potent herbs hidden.
          </Text>
        </MotiView>
      )}

      <PrimaryButton label={busy ? 'Aligning...' : 'Complete My Safety Check'} onPress={submit} loading={busy} />
      <Text style={styles.disclaimer}>
        This check is a safety gate, not a diagnosis. If any answer is "Yes", please also involve your healthcare provider.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headline: { ...TYPE.h1, fontSize: 24, lineHeight: 31 },
  sub: { ...TYPE.body, marginTop: 8 },
  error: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.terracotta },
  grid2: { flexDirection: 'row', gap: 12 },
  grid3: { flexDirection: 'row', gap: 12 },
  field: { flex: 1, gap: 6, marginBottom: 14 },
  label: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    minHeight: 48,
    paddingHorizontal: 14,
    fontFamily: FONTS.body,
    fontSize: 15,
    color: COLORS.ink,
  },
  unitRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  unitBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBtnActive: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  unitText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.muted },
  unitTextActive: { color: COLORS.sand },
  bmiChip: { backgroundColor: COLORS.goldSoft, borderRadius: RADIUS.md, padding: 12, marginBottom: 16 },
  bmiText: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.body },
  bmiValue: { fontFamily: FONTS.semibold, color: COLORS.forest },
  sectionTitle: { ...TYPE.h3, marginBottom: 14 },
  gentleNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.sageMist,
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: 16,
  },
  gentleNoticeText: { ...TYPE.small, flex: 1, color: COLORS.forest },
  disclaimer: { ...TYPE.small, textAlign: 'center', marginTop: 10 },
});
