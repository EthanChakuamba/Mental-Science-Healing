import React from 'react';
import { Text, StyleSheet, View } from 'react-native';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { Easing } from 'react-native-reanimated';
import { COLORS, FONTS, RADIUS, TYPE } from '../theme';

type Props = {
  cups: number;
  goal: number;
  onAdd: () => void;
  disabled?: boolean;
};

/**
 * Animated liquid-fill hydration counter: each cup raises a soft "water"
 * level inside the glass with a spring, and a small wave shimmer runs while
 * partially filled. One tap = +1 cup (48x48 target).
 */
export default function WaterCounter({ cups, goal, onAdd, disabled }: Props) {
  const clamped = Math.max(0, Math.min(goal, cups));
  const fillFraction = goal > 0 ? clamped / goal : 0;
  const complete = clamped >= goal;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="water" size={18} color={COLORS.sage} />
          <Text style={styles.title}>Hydration</Text>
        </View>
        <Text style={styles.count}>
          {clamped} / {goal} cups
        </Text>
      </View>

      <View style={styles.bodyRow}>
        <View style={styles.glass}>
          {/* liquid fill */}
          <MotiView
            key={clamped}
            from={{ height: `${Math.max(0, (clamped - 1) / goal) * 100}%` }}
            animate={{ height: `${fillFraction * 100}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 14 }}
            style={[styles.liquid, complete && styles.liquidComplete]}
          >
            <MotiView
              from={{ translateX: -8 }}
              animate={{ translateX: 8 }}
              transition={{ type: 'timing', duration: 2200, loop: true, repeatReverse: true, easing: Easing.linear }}
              style={styles.wave}
            />
          </MotiView>
        </View>

        <View style={styles.side}>
          <Text style={styles.hint}>
            {complete
              ? 'Fully watered. Your cells thank you.'
              : 'Sip slowly through the morning. Tap the cup each time you drink.'}
          </Text>
          <MotiView animate={{ scale: disabled ? 1 : 1 }} transition={{ type: 'spring' }}>
            <MotiView
              from={{ scale: 1 }}
              animate={{ scale: disabled ? 1 : [1, 1.04, 1] }}
              transition={{ type: 'timing', duration: 3000, loop: true, repeatReverse: true }}
            >
              <View style={[styles.cupButton, complete && styles.cupButtonDone, disabled && { opacity: 0.5 }]}>
                <MotiView key={cups} from={{ scale: 1.35 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}>
                  <Ionicons name="add" size={26} color={COLORS.sand} />
                </MotiView>
              </View>
            </MotiView>
          </MotiView>
          <Text style={styles.tapHint}>{complete ? 'All set' : 'Add a cup'}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    shadowColor: COLORS.forestDeep,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { ...TYPE.h3, color: COLORS.forest },
  count: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.muted },
  bodyRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 16 },
  glass: {
    width: 64,
    height: 110,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.sageLight,
    backgroundColor: COLORS.sageMist,
    overflow: 'hidden',
  },
  liquid: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.sage,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  liquidComplete: { backgroundColor: COLORS.forestSoft },
  wave: {
    position: 'absolute',
    top: -6,
    left: -6,
    right: -6,
    height: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  side: { flex: 1, alignItems: 'flex-start', gap: 10 },
  hint: { ...TYPE.small },
  cupButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cupButtonDone: { backgroundColor: COLORS.success },
  tapHint: { fontFamily: FONTS.label, fontSize: 11, color: COLORS.muted },
});
