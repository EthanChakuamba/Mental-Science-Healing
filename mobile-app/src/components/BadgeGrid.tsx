import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, TYPE } from '../theme';

type Milestone = {
  key: string;
  label: string;
  description: string;
  threshold: number;
  unlocked: boolean;
  unlockedAt?: string | null;
};

/**
 * Milestone badges (Loosening, Sweeping, Lightening, Aligned Vitality) with a
 * celebratory shimmer sweep the moment a badge is unlocked.
 */
export default function BadgeGrid({ milestones }: { milestones: Milestone[] }) {
  return (
    <View style={styles.grid}>
      {milestones.map((m, i) => (
        <MotiView
          key={m.key}
          from={{ opacity: 0, translateY: 10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'spring', delay: i * 90, stiffness: 220, damping: 20 }}
          style={[styles.card, m.unlocked ? styles.unlocked : styles.locked]}
        >
          <View style={styles.iconWrap}>
            <Ionicons name={m.unlocked ? 'medal' : 'lock-closed'} size={22} color={m.unlocked ? COLORS.sand : COLORS.sageLight} />
            {m.unlocked && (
              <MotiView
                from={{ translateX: -70 }}
                animate={{ translateX: 70 }}
                transition={{ type: 'timing', duration: 1600, delay: 200, loop: false }}
                style={styles.shimmer}
                pointerEvents="none"
              />
            )}
          </View>
          <Text style={[styles.label, { color: m.unlocked ? COLORS.sand : COLORS.muted }]}>{m.label}</Text>
          <Text style={[styles.desc, { color: m.unlocked ? COLORS.sageLight : COLORS.muted }]} numberOfLines={2}>
            {m.description}
          </Text>
          <Text style={[styles.threshold, { color: m.unlocked ? COLORS.gold : COLORS.muted }]}>V ≥ {m.threshold}</Text>
        </MotiView>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  card: {
    width: '47%',
    flexGrow: 1,
    borderRadius: RADIUS.lg,
    padding: 14,
    overflow: 'hidden',
    alignItems: 'flex-start',
  },
  unlocked: { backgroundColor: COLORS.forest },
  locked: { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.sageLight, borderStyle: 'dashed' },
  iconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 10, overflow: 'hidden' },
  shimmer: {
    position: 'absolute',
    top: -10,
    left: -10,
    width: 26,
    height: 70,
    backgroundColor: 'rgba(255,255,255,0.45)',
    transform: [{ rotate: '20deg' }],
  },
  label: { fontFamily: FONTS.semibold, fontSize: 14 },
  desc: { ...TYPE.small, marginTop: 3, fontSize: 11, lineHeight: 15 },
  threshold: { fontFamily: FONTS.semibold, fontSize: 11, marginTop: 8 },
});
