import React from 'react';
import { View, StyleSheet } from 'react-native';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { Easing } from 'react-native-reanimated';
import type { WindowKey } from '../theme';
import { WINDOW_SKIES } from '../theme';

/**
 * Ambient time-of-day sky: an animated gradient that shifts hue across the
 * four rhythm windows (morning gold -> midday sage -> evening terracotta ->
 * overnight deep forest).
 */
export default function WindowSky({ windowKey, height = 180, children }: { windowKey: WindowKey; height?: number; children?: React.ReactNode }) {
  const sky = WINDOW_SKIES[windowKey];
  return (
    <View style={[styles.wrap, { height }]}>
      <MotiView key={windowKey} from={{ opacity: 0.4 }} animate={{ opacity: 1 }} transition={{ type: 'timing', duration: 700 }} style={StyleSheet.absoluteFill}>
        <LinearGradient colors={sky.colors} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} />
      </MotiView>
      {/* slow drifting sun/moon glow */}
      <MotiView
        from={{ translateX: -30, opacity: 0.35 }}
        animate={{ translateX: 30, opacity: 0.6 }}
        transition={{ type: 'timing', duration: 8000, loop: true, repeatReverse: true, easing: Easing.linear }}
        style={styles.glow}
      />
      {children && <View style={styles.content}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  glow: {
    position: 'absolute',
    top: 24,
    right: 48,
    width: 90,
    height: 90,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  content: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
});
