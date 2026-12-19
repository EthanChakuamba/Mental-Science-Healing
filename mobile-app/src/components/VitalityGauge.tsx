import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedProps, withTiming, withDelay, Easing } from 'react-native-reanimated';
import { COLORS, FONTS, TYPE } from '../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  /** 0-100 vitality score */
  value: number | null;
  size?: number;
  /** fires after the fill animation settles (e.g. trigger badge shimmer) */
  onFilled?: () => void;
};

/**
 * Smoothly animated radial arc gauge that fills to the user's Vitality score.
 * Uses Reanimated strokeDashoffset on a react-native-svg circle (60fps).
 */
export default function VitalityGauge({ value, size = 220, onFilled }: Props) {
  const stroke = 14;
  const radius = (size - stroke) / 2 - 6;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(0);
  const target = Math.max(0, Math.min(100, value ?? 0));

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      150,
      withTiming(target / 100, { duration: 1400, easing: Easing.bezierFn(0.22, 1, 0.36, 1) }, (finished) => {
        if (finished && onFilled) onFilled();
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  const color = target >= 80 ? COLORS.success : target >= 60 ? COLORS.sage : COLORS.gold;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* track */}
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={COLORS.sageMist} strokeWidth={stroke} fill="none" />
        {/* fill */}
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={styles.value}>{value === null ? '-' : Math.round(target)}</Text>
        <Text style={styles.unit}>Vitality</Text>
        {value === null ? (
          <Text style={styles.sub}>Log today to see your V</Text>
        ) : (
          <Text style={styles.sub}>V = 100 - Obstruction</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  center: { position: 'absolute', alignItems: 'center' },
  value: { fontFamily: FONTS.serif, fontSize: 56, color: COLORS.forest, lineHeight: 62 },
  unit: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.sage, letterSpacing: 1.5, textTransform: 'uppercase' },
  sub: { ...TYPE.small, marginTop: 4 },
});
