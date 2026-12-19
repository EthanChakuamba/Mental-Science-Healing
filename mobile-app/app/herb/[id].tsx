import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import HerbSafetyBanner from '../../src/components/HerbSafetyBanner';
import TierGate from '../../src/components/TierGate';
import { SkeletonCard } from '../../src/components/Skeleton';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { herbsApi, type HerbDetail } from '../../src/lib/api';
import { useAuth, tierAtLeast } from '../../src/stores/auth';
import { herbConflicts } from '../../src/lib/safety';
import { cacheGet, cacheSet } from '../../src/lib/db';
import { CATEGORY_LABELS } from '../../src/lib/format';

/** Herb profile: names, benefits, step-by-step prep, dosage + dynamic safety alert banner. */
export default function HerbDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuth((s) => s.user);
  const healthFlags = useAuth((s) => s.healthFlags);
  const unlocked = tierAtLeast(user, 'herb_buyer');
  const [herb, setHerb] = useState<HerbDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      if (!unlocked) {
        // Free preview from cache (locked state still shows something useful)
        const cachedList = await cacheGet<any[]>('herbs-list');
        const cached = cachedList?.find((h) => h.id === id);
        if (cached) setHerb({ ...(cached as any), description: '', benefits: '', prep_instructions: '', dosage: '', conflicts: [], hasConflictWarning: false, disclaimer: '' });
        return;
      }
      try {
        const detail = await herbsApi.detail(String(id));
        setHerb(detail);
        await cacheSet(`herb-${id}`, detail);
      } catch (err: any) {
        if (err?.status === 404) {
          setError('This herb is no longer available.');
          return;
        }
        const cached = await cacheGet<HerbDetail>(`herb-${id}`);
        if (cached) {
          setHerb(cached);
        } else {
          setError(err.message);
        }
      }
    })();
  }, [id, unlocked]);

  if (error !== '') {
    return (
      <Screen>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <Ionicons name="chevron-back" size={22} color={COLORS.forest} />
          <Text style={styles.backText}>Back to dispensary</Text>
        </Pressable>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }

  if (!herb) {
    return (
      <Screen>
        <SkeletonCard height={140} />
        <View style={{ height: 14 }} />
        <SkeletonCard height={220} />
      </Screen>
    );
  }

  const conflicts = unlocked ? herb.conflicts : herbConflicts(herb.contraindication_tags, healthFlags);
  const prepSteps = herb.prep_instructions
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.backRow}>
        <Ionicons name="chevron-back" size={22} color={COLORS.forest} />
        <Text style={styles.backText}>Dispensary</Text>
      </Pressable>

      <MotiView from={{ opacity: 0, translateY: 12 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring' }}>
        <Text style={styles.title}>{herb.common_name}</Text>
        <Text style={styles.botanical}>{herb.botanical_name}</Text>
        <View style={styles.chipsRow}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{CATEGORY_LABELS[herb.category] ?? herb.category}</Text>
          </View>
          <View style={styles.codeChip}>
            <Text style={styles.codeText}>{herb.lookup_code}</Text>
          </View>
          {herb.isPurgative && (
            <View style={styles.purgChip}>
              <Text style={styles.purgText}>purgative</Text>
            </View>
          )}
        </View>
      </MotiView>

      <HerbSafetyBanner conflicts={conflicts} disclaimer={herb.disclaimer} />

      {!unlocked ? (
        <TierGate
          title="Full profile is locked"
          message="Herb Buyer Access unlocks the benefits, brewing and dosage guides, salad pairings and the personal safety checker."
          ctaLabel="Redeem package code"
          onCta={() => router.push('/paywall')}
        />
      ) : (
        <ScrollView scrollEnabled={false} showsVerticalScrollIndicator={false}>
          {herb.description !== '' && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About this herb</Text>
              <Text style={styles.body}>{herb.description}</Text>
            </View>
          )}

          {herb.benefits !== '' && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Traditional benefits</Text>
              <Text style={styles.body}>{herb.benefits}</Text>
            </View>
          )}

          {prepSteps.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Step-by-step preparation</Text>
              {prepSteps.map((step, i) => (
                <MotiView key={i} from={{ opacity: 0, translateX: -8 }} animate={{ opacity: 1, translateX: 0 }} transition={{ delay: i * 80 }} style={styles.stepRow}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step.replace(/^\d+\.\s*/, '')}</Text>
                </MotiView>
              ))}
            </View>
          )}

          {herb.dosage !== '' && (
            <View style={styles.dosageCard}>
              <View style={styles.dosageHeader}>
                <Ionicons name="time" size={16} color={COLORS.forest} />
                <Text style={styles.dosageTitle}>Dosage & rhythm</Text>
              </View>
              <Text style={styles.body}>{herb.dosage}</Text>
            </View>
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, marginBottom: 4 },
  backText: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.sage },
  title: { ...TYPE.h1 },
  botanical: { fontFamily: FONTS.body, fontSize: 14, fontStyle: 'italic', color: COLORS.muted, marginTop: 2 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 6 },
  chip: { backgroundColor: COLORS.sageMist, borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontFamily: FONTS.medium, fontSize: 11, color: COLORS.forest, textTransform: 'capitalize' },
  codeChip: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.sageLight, borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 6 },
  codeText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.muted, letterSpacing: 0.5 },
  purgChip: { backgroundColor: COLORS.terracottaSoft, borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 6 },
  purgText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.terracotta },
  section: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 14,
  },
  sectionTitle: { ...TYPE.h3, marginBottom: 8 },
  body: { ...TYPE.body },
  stepRow: { flexDirection: 'row', gap: 12, marginBottom: 10, alignItems: 'flex-start' },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.forest,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.sand },
  stepText: { ...TYPE.body, flex: 1 },
  dosageCard: {
    backgroundColor: COLORS.goldSoft,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 14,
    marginBottom: 20,
  },
  dosageHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  dosageTitle: { ...TYPE.h3, color: COLORS.forest },
  error: { ...TYPE.body, color: COLORS.terracotta, marginTop: 20 },
});
