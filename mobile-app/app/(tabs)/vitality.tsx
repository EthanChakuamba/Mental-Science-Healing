import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { router } from 'expo-router';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import VitalityGauge from '../../src/components/VitalityGauge';
import DualLineChart from '../../src/components/DualLineChart';
import BadgeGrid from '../../src/components/BadgeGrid';
import PrimaryButton from '../../src/components/PrimaryButton';
import TierGate from '../../src/components/TierGate';
import { SkeletonCard } from '../../src/components/Skeleton';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { useAuth, tierAtLeast } from '../../src/stores/auth';
import { vitalityApi } from '../../src/lib/api';
import { computeVitality } from '../../src/lib/vitality';

type Summary = {
  hasHeight: boolean;
  hasLogs: boolean;
  latest: { date: string; weightKg: number | null; bmi: number | null; bloatingScore: number | null; fogScore: number | null; mucusScore: number | null; bmiObstruction: number | null; dailyObstruction: number | null; vitality: number | null } | null;
  streak: number;
  mode: 'cleansing' | 'maintenance';
  isGentleMode: boolean;
  milestones: { key: string; label: string; description: string; threshold: number; unlocked: boolean; unlockedAt: string | null }[];
  history7: { date: string; vitality: number | null; obstruction: number }[];
};

/**
 * Module B: Vitality Tracker (V = P - O).
 * Free tier sees the concept explained with an upgrade gate; Herb Buyer gets
 * the standard tracker; Inner Circle adds multi-month analytics and badges.
 */
export default function VitalityScreen() {
  const user = useAuth((s) => s.user);
  const canUseTracker = tierAtLeast(user, 'herb_buyer');
  const isPremium = tierAtLeast(user, 'premium');

  const [summary, setSummary] = useState<Summary | null>(null);
  const [history90, setHistory90] = useState<{ date: string; vitality: number | null; obstruction: number | null }[] | null>(null);
  const [insights, setInsights] = useState<any>(null);
  const [bloating, setBloating] = useState(0);
  const [fog, setFog] = useState(0);
  const [mucus, setMucus] = useState(0);
  const [weight, setWeight] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [celebrate, setCelebrate] = useState(false);

  const load = useCallback(async () => {
    if (!canUseTracker) return;
    try {
      const data = (await vitalityApi.summary()) as Summary;
      setSummary(data);
      if (data.latest) {
        setBloating(data.latest.bloatingScore ?? 0);
        setFog(data.latest.fogScore ?? 0);
        setMucus(data.latest.mucusScore ?? 0);
        if (data.latest.weightKg) setWeight(String(data.latest.weightKg));
      }
      if (isPremium) {
        const logs = await vitalityApi.logs(90);
        setHistory90(logs.logs.map((l: any) => ({ date: l.date, vitality: l.vitality, obstruction: (l.bmiObstruction ?? 0) + (l.dailyObstruction ?? 0) })));
        vitalityApi.insights().then(setInsights).catch(() => {});
      }
    } catch (err: any) {
      if (err?.code === 'TIER_REQUIRED') {
        // expired mid-session - refresh cached tier
        useAuth.getState().refreshUser();
      }
    }
  }, [canUseTracker, isPremium]);

  useEffect(() => {
    load();
  }, [load]);

  if (!canUseTracker) {
    return (
      <Screen>
        <Text style={styles.title}>Vitality Tracker</Text>
        <View style={styles.conceptCard}>
          <Text style={styles.conceptTitle}>V = P - O</Text>
          <Text style={styles.conceptBody}>
            Power minus Obstruction. Your body's power is fixed at 100 - what changes is how much is blocked: structural
            (weight above BMI 23.5) and functional (your evening check-ins). Clear the obstruction, and the power shows
            itself.
          </Text>
        </View>
        <TierGate
          title="Track your vitality"
          message="The V = P - O tracker, weight logging and trend lines unlock with Herb Buyer Access - redeem a package QR code to begin."
          ctaLabel="Redeem a code"
          onCta={() => router.push('/paywall')}
        />
      </Screen>
    );
  }

  const preview = computeVitality({ bmi: summary?.latest?.bmi ?? null, bloating, fog, mucus });
  const maintenance = summary?.mode === 'maintenance' || preview.mode === 'maintenance';

  const save = async () => {
    setBusy(true);
    setNotice('');
    setNewBadges([]);
    try {
      const w = Number(weight);
      const res = await vitalityApi.log({
        ...(w > 0 ? { weightKg: w } : {}),
        bloating,
        fog,
        mucus,
      });
      if (res.safetyFloorTriggered) {
        setNotice('Your BMI reached the 18.5 safety floor. Weight-loss framing is switched off - welcome to Maintenance & Rebuilding Mode.');
      }
      if (res.newlyUnlocked?.length) {
        setNewBadges(res.newlyUnlocked);
        setCelebrate(true);
        setTimeout(() => setCelebrate(false), 2200);
      }
      await load();
    } catch (err: any) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Vitality</Text>
        {summary && (
          <View style={styles.streakChip}>
            <Ionicons name="flame" size={13} color={COLORS.gold} />
            <Text style={styles.streakText}>{summary.streak} day streak</Text>
          </View>
        )}
      </View>

      {maintenance && (
        <MotiView style={styles.maintenanceBox}>
          <Ionicons name="shield-checkmark" size={18} color={COLORS.forest} />
          <Text style={styles.maintenanceText}>Maintenance & Rebuilding Mode - nourishment first, no weight-loss goals.</Text>
        </MotiView>
      )}

      <MotiView animate={celebrate ? { scale: [1, 1.03, 1] } : { scale: 1 }} transition={{ type: 'spring' }}>
        <VitalityGauge value={preview.vitality} onFilled={() => {}} />
      </MotiView>

      <View style={styles.breakdown}>
        <Text style={styles.breakdownLine}>
          Structural obstruction (BMI): <Text style={styles.breakdownValue}>{preview.bmiObstruction.toFixed(2)} pts</Text>
        </Text>
        <Text style={styles.breakdownLine}>
          Daily functional obstruction: <Text style={styles.breakdownValue}>{preview.dailyObstruction} / 30 pts</Text>
        </Text>
        <Text style={styles.breakdownLine}>
          V = 100 - ({preview.bmiObstruction.toFixed(2)} + {preview.dailyObstruction}) = <Text style={styles.breakdownValue}>{preview.vitality.toFixed(2)}</Text>
        </Text>
      </View>

      {/* Evening check-in sliders (haptic-style) */}
      <View style={styles.slidersCard}>
        <Text style={styles.sectionTitle}>Evening check-in</Text>
        {[
          { label: 'Digestive heaviness / bloating', value: bloating, set: setBloating },
          { label: 'Morning sluggishness / brain fog', value: fog, set: setFog },
          { label: 'Tongue coating / mucus buildup', value: mucus, set: setMucus },
        ].map((row) => (
          <View key={row.label} style={styles.sliderRow}>
            <Text style={styles.sliderLabel}>{row.label}</Text>
            <View style={styles.sliderLine}>
              <Slider
                minimumValue={0}
                maximumValue={10}
                step={1}
                value={row.value}
                onValueChange={(v) => row.set(v)}
                onSlidingComplete={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }}
                minimumTrackTintColor={COLORS.sage}
                maximumTrackTintColor={COLORS.sageLight}
                thumbTintColor={COLORS.forest}
                style={styles.slider}
              />
              <Text style={styles.sliderValue}>{row.value}</Text>
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Weekly weight log (kg)</Text>
        <View style={styles.weightRow}>
          <TextInput style={styles.weightInput} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="75.4" placeholderTextColor={COLORS.muted} />
          {summary?.latest?.bmi != null && <Text style={styles.bmiNote}>BMI {summary.latest.bmi.toFixed(1)}</Text>}
        </View>

        <PrimaryButton label={busy ? 'Saving...' : "Save Today's Check-in"} onPress={save} loading={busy} />
        {notice !== '' && <Text style={styles.notice}>{notice}</Text>}
        {newBadges.length > 0 && (
          <MotiView from={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring' }} style={styles.badgeToast}>
            <Ionicons name="medal" size={20} color={COLORS.gold} />
            <Text style={styles.badgeToastText}>Milestone unlocked: {newBadges.map((k) => k.replace(/_/g, ' ')).join(', ')}</Text>
          </MotiView>
        )}
      </View>

      {/* Advanced analytics (Inner Circle) */}
      {isPremium ? (
        <View style={styles.analyticsCard}>
          <Text style={styles.sectionTitle}>Advanced analytics</Text>
          {!history90 ? (
            <SkeletonCard height={180} />
          ) : (
            <DualLineChart data={history90} height={200} />
          )}
          {insights?.available && (
            <View style={styles.insightBox}>
              <Text style={styles.insightTitle}>Insight</Text>
              <Text style={styles.insightBody}>{insights.note}</Text>
              <Text style={styles.insightMeta}>
                Dominant symptom: {insights.dominantSymptom} · 7-day obstruction avg {insights.avgDailyObstructionLast7}
              </Text>
            </View>
          )}
          <Text style={styles.sectionTitle}>Milestones</Text>
          {summary && <BadgeGrid milestones={summary.milestones} />}
        </View>
      ) : (
        <TierGate
          title="Multi-month trends & badges"
          message="Inner Circle Mastery unlocks the dual-line trend charts, symptom correlation insights and milestone badges."
          ctaLabel="See the Inner Circle"
          onCta={() => router.push('/paywall')}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  title: { ...TYPE.h1 },
  streakChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.goldSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill },
  streakText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.forest },
  maintenanceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.sageMist,
    borderRadius: RADIUS.md,
    padding: 12,
    marginTop: 14,
  },
  maintenanceText: { ...TYPE.small, flex: 1, color: COLORS.forest },
  breakdown: { alignItems: 'center', marginTop: 12, gap: 4 },
  breakdownLine: { ...TYPE.small },
  breakdownValue: { fontFamily: FONTS.semibold, color: COLORS.forest },
  slidersCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 18,
    gap: 6,
  },
  sectionTitle: { ...TYPE.h3, marginTop: 6, marginBottom: 8 },
  sliderRow: { marginBottom: 6 },
  sliderLabel: { ...TYPE.small },
  sliderLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  slider: { flex: 1, height: 44 },
  sliderValue: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.forest, width: 26, textAlign: 'center' },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  weightInput: {
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.sand,
    minHeight: 48,
    paddingHorizontal: 14,
    fontFamily: FONTS.semibold,
    fontSize: 16,
    color: COLORS.ink,
    width: 140,
  },
  bmiNote: { ...TYPE.small },
  notice: { ...TYPE.small, color: COLORS.terracotta, marginTop: 8 },
  badgeToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.goldSoft,
    borderRadius: RADIUS.md,
    padding: 12,
    marginTop: 10,
  },
  badgeToastText: { ...TYPE.small, flex: 1, color: COLORS.forest },
  analyticsCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 18,
  },
  insightBox: { backgroundColor: COLORS.sageMist, borderRadius: RADIUS.md, padding: 12, marginTop: 10 },
  insightTitle: { ...TYPE.label, marginBottom: 4 },
  insightBody: { ...TYPE.small, color: COLORS.forest },
  insightMeta: { ...TYPE.small, marginTop: 6 },
  conceptCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 20,
    marginTop: 8,
    gap: 8,
  },
  conceptTitle: { fontFamily: FONTS.serif, fontSize: 30, color: COLORS.forest },
  conceptBody: { ...TYPE.body },
});
