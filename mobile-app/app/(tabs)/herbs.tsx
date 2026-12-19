import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, FlatList } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import PrimaryButton from '../../src/components/PrimaryButton';
import TierGate from '../../src/components/TierGate';
import EmptyState from '../../src/components/EmptyState';
import { SkeletonList } from '../../src/components/Skeleton';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { herbsApi, scanApi, type HerbSummary } from '../../src/lib/api';
import { useAuth, tierAtLeast } from '../../src/stores/auth';
import { cacheGet, cacheSet } from '../../src/lib/db';
import { CATEGORY_LABELS } from '../../src/lib/format';

/**
 * Module C: QR-Code Herbal Dispensary index.
 * Camera scanner + manual code fallback; profile detail is gated to Herb Buyer.
 */
export default function HerbsScreen() {
  const user = useAuth((s) => s.user);
  const unlocked = tierAtLeast(user, 'herb_buyer');
  const [herbs, setHerbs] = useState<HerbSummary[] | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await herbsApi.list();
      setHerbs(data.herbs);
      await cacheSet('herbs-list', data.herbs);
    } catch {
      const cached = await cacheGet<HerbSummary[]>('herbs-list');
      if (cached) setHerbs(cached);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, user?.accessTier]);

  const lookup = async () => {
    setCodeError('');
    try {
      const result = await scanApi.scan(code.trim().toUpperCase());
      if (result.type === 'herb') {
        if (result.locked) {
          router.push('/paywall');
        } else {
          router.push(`/herb/${result.herb.id}`);
        }
      } else {
        router.push(`/paywall?voucher=${encodeURIComponent(result.code)}`);
      }
    } catch (err: any) {
      setCodeError(err.message);
    }
  };

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Herbal Dispensary</Text>
        <Pressable onPress={() => router.push('/scanner')} style={styles.scanBtn} accessibilityLabel="Open QR scanner">
          <Ionicons name="scan" size={22} color={COLORS.sand} />
        </Pressable>
      </View>
      <Text style={styles.sub}>Scan the QR on your herbal package or dispensary signage, or type the printed code.</Text>

      <View style={styles.codeRow}>
        <TextInput
          style={styles.codeInput}
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase())}
          placeholder="HERB-MUF-001 or HERB-2026-FREE"
          placeholderTextColor={COLORS.muted}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <PrimaryButton label="Open" onPress={lookup} small disabled={code.trim().length < 6} />
      </View>
      {codeError !== '' && <Text style={styles.error}>{codeError}</Text>}

      {!unlocked ? (
        <>
          {herbs && (
            <View style={{ marginTop: 14 }}>
              {herbs.slice(0, 3).map((h) => (
                <View key={h.id} style={[styles.herbRow, styles.herbRowLocked]}>
                  <Ionicons name="lock-closed" size={16} color={COLORS.sageLight} />
                  <Text style={[styles.herbName, { color: COLORS.muted }]}>{h.common_name}</Text>
                  <Text style={styles.herbCat}>{CATEGORY_LABELS[h.category] ?? h.category}</Text>
                </View>
              ))}
            </View>
          )}
          <TierGate
            title="Unlock the full dispensary"
            message="Herb Buyer Access reveals brewing steps, dosages, salad pairings and your personal safety checker. Redeem the code printed on your herbal package."
            ctaLabel="Redeem package code"
            onCta={() => router.push('/paywall')}
          />
        </>
      ) : !herbs ? (
        <SkeletonList count={4} />
      ) : herbs.length === 0 ? (
        <EmptyState title="No herbs yet" message="Your healer is still stocking the dispensary. Check back soon." />
      ) : (
        <FlatList
          data={herbs}
          keyExtractor={(h) => h.id}
          scrollEnabled={false}
          contentContainerStyle={styles.list}
          renderItem={({ item, index }) => (
            <MotiView from={{ opacity: 0, translateY: 12 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', delay: index * 50, damping: 18 }}>
              <Pressable onPress={() => router.push(`/herb/${item.id}`)} accessibilityRole="button">
                <View style={styles.herbRow}>
                  <View style={styles.herbIcon}>
                    <Ionicons name={item.isPurgative ? 'alert-circle' : 'leaf'} size={18} color={item.isPurgative ? COLORS.terracotta : COLORS.sage} />
                  </View>
                  <View style={styles.herbMeta}>
                    <Text style={styles.herbName}>{item.common_name}</Text>
                    <Text style={styles.herbBotanical}>{item.botanical_name}</Text>
                  </View>
                  <View style={styles.herbRight}>
                    <Text style={styles.herbCat}>{CATEGORY_LABELS[item.category] ?? item.category}</Text>
                    {(item.contraindication_tags?.length ?? 0) > 0 && (
                      <Ionicons name="warning" size={14} color={COLORS.terracotta} />
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
                </View>
              </Pressable>
            </MotiView>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  title: { ...TYPE.h1 },
  scanBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.forest, alignItems: 'center', justifyContent: 'center' },
  sub: { ...TYPE.body, marginTop: 6 },
  codeRow: { flexDirection: 'row', gap: 10, marginTop: 14, alignItems: 'center' },
  codeInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    minHeight: 48,
    paddingHorizontal: 14,
    fontFamily: FONTS.semibold,
    fontSize: 14,
    color: COLORS.forest,
    letterSpacing: 0.5,
  },
  error: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.terracotta, marginTop: 8 },
  list: { marginTop: 16, gap: 10 },
  herbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    padding: 14,
  },
  herbRowLocked: { opacity: 0.8 },
  herbIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.sageMist, alignItems: 'center', justifyContent: 'center' },
  herbMeta: { flex: 1 },
  herbName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.forest },
  herbBotanical: { fontFamily: FONTS.body, fontSize: 12, fontStyle: 'italic', color: COLORS.muted },
  herbRight: { alignItems: 'flex-end', gap: 2 },
  herbCat: { fontFamily: FONTS.label, fontSize: 10, color: COLORS.muted, textTransform: 'uppercase' },
});
