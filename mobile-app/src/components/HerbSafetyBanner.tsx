import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../theme';

type Props = {
  conflicts: { tag: string; message: string }[];
  disclaimer?: string;
};

/** High-contrast pulsing alert banner for herb contraindication conflicts. */
export default function HerbSafetyBanner({ conflicts, disclaimer }: Props) {
  if (!conflicts.length) return null;
  return (
    <MotiView
      from={{ opacity: 0, translateY: -6 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 18 }}
      style={styles.wrap}
    >
      <MotiView
        from={{ opacity: 1 }}
        animate={{ opacity: 0.75 }}
        transition={{ type: 'timing', duration: 1200, loop: true, repeatReverse: true }}
        style={styles.pulseLayer}
      />
      <View style={styles.inner}>
        <View style={styles.headerRow}>
          <Ionicons name="warning" size={18} color={COLORS.white} />
          <Text style={styles.title}>Safety warning</Text>
        </View>
        {conflicts.map((c) => (
          <Text key={c.tag + c.message} style={styles.item}>
            • {c.message}
          </Text>
        ))}
        <Text style={styles.action}>Consult your healthcare provider before using this herb.</Text>
        {disclaimer ? <Text style={styles.disclaimer}>{disclaimer}</Text> : null}
      </View>
    </MotiView>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: RADIUS.md, overflow: 'hidden', backgroundColor: COLORS.terracotta, marginBottom: 16 },
  pulseLayer: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.12)' },
  inner: { padding: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  title: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.white, letterSpacing: 0.5 },
  item: { fontFamily: FONTS.body, fontSize: 13.5, color: COLORS.white, lineHeight: 19 },
  action: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.white, marginTop: 8 },
  disclaimer: { fontFamily: FONTS.body, fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 6 },
});
