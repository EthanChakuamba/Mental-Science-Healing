import React, { useState } from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../theme';

type Props = {
  label: string;
  logged: boolean;
  onPress: () => Promise<void> | void;
  icon?: keyof typeof Ionicons.glyphMap;
};

/**
 * Satisfying botanical ripple/checkmark burst button for one-tap logging
 * ("Log Morning Tea"): expanding rings + leaf check burst + success haptics.
 */
export default function LogRippleButton({ label, logged, onPress, icon = 'leaf' }: Props) {
  const [burst, setBurst] = useState(0);

  const handle = async () => {
    if (!logged) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setBurst((b) => b + 1);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    await onPress();
  };

  return (
    <Pressable onPress={handle} style={styles.press} disabled={false} accessibilityRole="button">
      <View style={styles.inner}>
        {/* ripple rings on each new log */}
        {burst > 0 && !logged && (
          <MotiView key={burst} from={{ scale: 0.4, opacity: 0.8 }} animate={{ scale: 2.2, opacity: 0 }} transition={{ type: 'timing', duration: 900 }} style={styles.ripple} pointerEvents="none" />
        )}
        <MotiView
          animate={{
            backgroundColor: logged ? COLORS.success : COLORS.forest,
            scale: logged ? 1 : 1,
          }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          style={styles.circle}
        >
          <MotiView key={`${burst}-${logged}`} from={{ scale: 0.6, rotate: '-30deg' }} animate={{ scale: 1, rotate: '0deg' }} transition={{ type: 'spring', stiffness: 320, damping: 14 }}>
            <Ionicons name={logged ? 'checkmark' : icon} size={26} color={COLORS.sand} />
          </MotiView>
        </MotiView>
        <MotiView animate={{ scale: logged ? 1 : 1 }} key={`t-${burst}`}>
          <Text style={[styles.label, logged && styles.labelDone]}>{logged ? 'Logged for today' : label}</Text>
        </MotiView>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: { borderRadius: RADIUS.lg },
  inner: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 18,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.sageLight,
  },
  ripple: {
    position: 'absolute',
    top: 10,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: COLORS.success,
  },
  circle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.forest },
  labelDone: { color: COLORS.success },
});
