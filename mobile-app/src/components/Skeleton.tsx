import React from 'react';
import { View, StyleSheet } from 'react-native';
import { MotiView } from 'moti';
import { COLORS, RADIUS } from '../theme';

/** Skeleton loaders + gentle fade-ins so there are never abrupt jumps. */
export function SkeletonCard({ height = 88, style }: { height?: number; style?: object }) {
  return (
    <MotiView from={{ opacity: 0.4 }} animate={{ opacity: 0.9 }} transition={{ type: 'timing', duration: 800, loop: true, repeatReverse: true }} style={[styles.card, { height }, style]}>
      <View style={styles.lineWide} />
      <View style={styles.lineMid} />
    </MotiView>
  );
}

export function SkeletonList({ count = 3, height = 88 }: { count?: number; height?: number }) {
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.sageMist,
    borderRadius: RADIUS.lg,
    padding: 16,
    justifyContent: 'center',
    gap: 10,
  },
  lineWide: { width: '70%', height: 12, borderRadius: 6, backgroundColor: COLORS.sageLight },
  lineMid: { width: '45%', height: 10, borderRadius: 5, backgroundColor: COLORS.sageLight, opacity: 0.6 },
});
