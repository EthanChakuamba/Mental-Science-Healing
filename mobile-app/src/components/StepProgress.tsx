import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MotiView } from 'moti';
import { COLORS, FONTS, RADIUS } from '../theme';

/** Animated step-progress indicator for the onboarding horizontal cards. */
export default function StepProgress({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View style={styles.wrap}>
      {steps.map((label, i) => {
        const active = i === current;
        const done = i < current;
        return (
          <MotiView key={label} from={{ opacity: 0.6 }} animate={{ opacity: 1 }} transition={{ delay: i * 80 }} style={styles.item}>
            <MotiView
              animate={{
                width: active ? 28 : 10,
                backgroundColor: done || active ? COLORS.sage : COLORS.sageLight,
              }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              style={styles.dot}
            />
            <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
          </MotiView>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  item: { alignItems: 'center', gap: 6 },
  dot: { height: 10, borderRadius: RADIUS.pill },
  label: { fontFamily: FONTS.label, fontSize: 11, color: COLORS.muted },
  labelActive: { color: COLORS.forest },
});
