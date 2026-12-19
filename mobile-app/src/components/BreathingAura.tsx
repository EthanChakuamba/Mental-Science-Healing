import React from 'react';
import { View, StyleSheet, DimensionValue } from 'react-native';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { Easing } from 'react-native-reanimated';
import { COLORS } from '../theme';

/**
 * Gentle breathing/pulsing aura - the Welcome Screen's grounding presence.
 * Three concentric rings expand on a slow 6s "breathe in / breathe out" cycle.
 */
export default function BreathingAura({ size = 220 }: { size?: number }) {
  return (
    <View style={[styles.wrap, { width: size as DimensionValue, height: size as DimensionValue }]}>
      {[0, 1, 2].map((i) => (
        <MotiView
          key={i}
          from={{ scale: 0.6, opacity: 0.35 }}
          animate={{ scale: 1.15, opacity: 0 }}
          transition={{ type: 'timing', duration: 6000, delay: i * 2000, loop: true, repeatReverse: false }}
          style={[styles.ring, { width: size, height: size }]}
        />
      ))}
      <MotiView
        from={{ scale: 0.92 }}
        animate={{ scale: 1.06 }}
        transition={{ type: 'timing', duration: 3000, loop: true, repeatReverse: true, easing: Easing.linear }}
        style={[styles.core, { width: size * 0.62, height: size * 0.62 }]}
      >
        <Ionicons name="leaf" size={size * 0.3} color={COLORS.sand} />
      </MotiView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: COLORS.sage,
    backgroundColor: 'transparent',
  },
  core: {
    borderRadius: 999,
    backgroundColor: COLORS.forest,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.forestDeep,
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
});
