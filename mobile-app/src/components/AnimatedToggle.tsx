import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MotiView } from 'moti';
import { COLORS, FONTS, RADIUS } from '../theme';

type Props = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

/**
 * Tactile spring-animated Yes/No safety toggle - the heart of the triage gate.
 * Selecting "Yes" gives a heavier haptic (double-tap) to underline the stakes.
 */
export default function AnimatedToggle({ label, value, onChange, disabled }: Props) {
  const pick = (next: boolean) => {
    if (disabled) return;
    Haptics.impactAsync(next ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onChange(next);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.buttons}>
        {(['No', 'Yes'] as const).map((option) => {
          const selected = value === (option === 'Yes');
          return (
            <Pressable
              key={option}
              onPress={() => pick(option === 'Yes')}
              style={styles.pressWrap}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <MotiView
                animate={{
                  backgroundColor: selected ? (option === 'Yes' ? COLORS.terracotta : COLORS.forest) : COLORS.white,
                  scale: selected ? 1.03 : 1,
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                style={[styles.button, selected && styles.selectedShadow]}
              >
                <MotiView animate={{ scale: selected ? 1 : 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
                  <Text style={[styles.optionText, { color: selected ? COLORS.sand : COLORS.muted }]}>{option}</Text>
                </MotiView>
              </MotiView>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 18 },
  label: { fontFamily: FONTS.body, fontSize: 15, color: COLORS.body, marginBottom: 8, lineHeight: 21 },
  buttons: { flexDirection: 'row', gap: 12 },
  pressWrap: { flex: 1 },
  button: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedShadow: { borderColor: 'transparent', shadowColor: COLORS.forestDeep, shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  optionText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
