import React, { useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Pressable } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import StepProgress from '../../src/components/StepProgress';
import PrimaryButton from '../../src/components/PrimaryButton';
import { COLORS, FONTS, RADIUS, TYPE, LAYOUT } from '../../src/theme';
import { useAuth } from '../../src/stores/auth';

const STEPS = [
  {
    icon: 'shield-checkmark' as const,
    title: 'Screen & Align',
    body: 'Complete your safety check so your protocol fits your body. Answers stay private and shape every recommendation.',
    color: COLORS.sage,
  },
  {
    icon: 'sunny' as const,
    title: 'Follow the Daily Rhythm',
    body: 'Morning herbal fast, midday fruit, evening herbal salad. Four gentle windows, one calm day.',
    color: COLORS.gold,
  },
  {
    icon: 'trending-up' as const,
    title: 'Clear & Rise',
    body: "Track your V = P - O vitality as internal obstruction leaves. Watch the line rise, week by week.",
    color: COLORS.terracotta,
  },
];

/** The 3-Step Plan screen - smooth horizontal card transitions with step dots. */
export default function PlanScreen() {
  const [index, setIndex] = useState(0);
  const user = useAuth((s) => s.user);
  const width = Dimensions.get('window').width;
  const cardWidth = Math.min(width - LAYOUT.screenPadding * 2, 420);

  const next = () => {
    if (index < STEPS.length - 1) setIndex(index + 1);
    else router.push(user ? '/onboarding/triage' : '/onboarding/account');
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Text style={styles.kicker}>Your path in three steps</Text>
        <StepProgress steps={['Screen', 'Rhythm', 'Rise']} current={index} />
      </View>

      <View style={styles.cardArea}>
        <MotiView
          key={index}
          from={{ opacity: 0, translateX: 60 }}
          animate={{ opacity: 1, translateX: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          style={[styles.card, { width: cardWidth }]}
        >
          <View style={[styles.iconWrap, { backgroundColor: `${STEPS[index].color}22` }]}>
            <Ionicons name={STEPS[index].icon} size={30} color={STEPS[index].color} />
          </View>
          <Text style={styles.stepNumber}>Step {index + 1}</Text>
          <Text style={styles.title}>{STEPS[index].title}</Text>
          <Text style={styles.body}>{STEPS[index].body}</Text>
        </MotiView>
      </View>

      <View style={styles.footer}>
        {index > 0 ? (
          <Pressable onPress={() => setIndex(index - 1)} style={styles.back}>
            <Ionicons name="chevron-back" size={22} color={COLORS.sage} />
          </Pressable>
        ) : (
          <View style={styles.back} />
        )}
        <PrimaryButton label={index < STEPS.length - 1 ? 'Next' : 'Begin My Safety Check'} onPress={next} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: 18, alignItems: 'center', marginTop: 12 },
  kicker: { ...TYPE.label, textTransform: 'uppercase', letterSpacing: 1.5 },
  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg + 4,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    minHeight: 320,
    justifyContent: 'center',
    shadowColor: COLORS.forestDeep,
    shadowOpacity: 0.08,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  iconWrap: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  stepNumber: { ...TYPE.label, textTransform: 'uppercase', letterSpacing: 1.5 },
  title: { ...TYPE.h1, textAlign: 'center' },
  body: { ...TYPE.body, textAlign: 'center', marginTop: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 16 },
  back: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.sageLight },
});
