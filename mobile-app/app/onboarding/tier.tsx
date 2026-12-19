import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import PrimaryButton from '../../src/components/PrimaryButton';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { onboardingApi } from '../../src/lib/api';

const TIERS = [
  {
    level: 1 as const,
    title: 'Gentle Transition',
    body: 'Gradual removal of heavy starches and processed foods. Your meals stay familiar while the heaviest obstructions leave first.',
    icon: 'leaf' as const,
    color: COLORS.sage,
  },
  {
    level: 2 as const,
    title: 'Active Cleansing',
    body: 'The standard daily rhythm: morning herbal fast, midday fruit, evening starchless salad - and quiet evenings.',
    icon: 'sunny' as const,
    color: COLORS.gold,
  },
  {
    level: 3 as const,
    title: 'Deep Reset',
    body: 'Strict adherence for experienced users whose bodies have already adapted over weeks of practice.',
    icon: 'sparkles' as const,
    color: COLORS.terracotta,
  },
];

/** Protocol Tier Selection - only reachable when all safety flags are "No". */
export default function TierScreen() {
  const [selected, setSelected] = useState<1 | 2 | 3 | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await onboardingApi.protocol(selected);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/(tabs)/home');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={styles.title}>Choose your protocol tier</Text>
      <Text style={styles.sub}>
        A clean safety check means the full path is open. Choose where you begin - you can adjust later as your body adapts.
      </Text>

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      {TIERS.map((tier, i) => {
        const active = selected === tier.level;
        return (
          <MotiView key={tier.level} from={{ opacity: 0, translateY: 14 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', delay: i * 100, damping: 18 }}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setSelected(tier.level);
              }}
              accessibilityRole="button"
            >
              <MotiView
                animate={{
                  scale: active ? 1.02 : 1,
                  borderColor: active ? tier.color : COLORS.sageLight,
                }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                style={styles.card}
              >
                <View style={[styles.iconWrap, { backgroundColor: `${tier.color}22` }]}>
                  <Ionicons name={tier.icon} size={22} color={tier.color} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.cardTitle}>
                    Tier {tier.level}: {tier.title}
                  </Text>
                  <Text style={styles.cardBody}>{tier.body}</Text>
                </View>
                <View style={[styles.radio, active && { backgroundColor: tier.color }]}>
                  {active && <Ionicons name="checkmark" size={16} color={COLORS.sand} />}
                </View>
              </MotiView>
            </Pressable>
          </MotiView>
        );
      })}

      <PrimaryButton label={busy ? 'Setting your path...' : 'Lock In My Tier'} onPress={confirm} disabled={!selected || busy} loading={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...TYPE.h1 },
  sub: { ...TYPE.body, marginBottom: 16 },
  error: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.terracotta, marginBottom: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.white,
    borderWidth: 2,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 14,
  },
  iconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  textWrap: { flex: 1 },
  cardTitle: { ...TYPE.h3 },
  cardBody: { ...TYPE.small, marginTop: 4 },
  radio: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.sageLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
