import React from 'react';
import { Pressable, Text, StyleSheet, ActivityIndicator, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MotiView } from 'moti';
import { COLORS, FONTS, LAYOUT, RADIUS } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'gold' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  small?: boolean;
};

export default function PrimaryButton({ label, onPress, variant = 'primary', disabled, loading, icon, small }: Props) {
  const bg = { primary: COLORS.forest, ghost: 'transparent', gold: COLORS.gold, danger: COLORS.terracotta }[variant];
  const fg = variant === 'gold' ? COLORS.forestDeep : variant === 'ghost' ? COLORS.forest : COLORS.sand;

  return (
    <MotiView from={{ opacity: 0, translateY: 8 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', delay: 60 }}>
      <Pressable
        onPress={() => {
          if (!disabled && !loading) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onPress();
        }}
        disabled={disabled || loading}
        style={({ pressed }) => [
          styles.base,
          { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, minHeight: small ? 44 : LAYOUT.tapMin },
          variant === 'ghost' && styles.ghost,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <View style={styles.row}>
            {icon}
            <Text style={[styles.label, { color: fg }]}>{label}</Text>
          </View>
        )}
      </Pressable>
    </MotiView>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  ghost: { borderWidth: 1.5, borderColor: COLORS.sage },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontFamily: FONTS.semibold, fontSize: 16 },
});
