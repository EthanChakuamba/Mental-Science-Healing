import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import Screen from '../src/components/Screen';
import BreathingAura from '../src/components/BreathingAura';
import PrimaryButton from '../src/components/PrimaryButton';
import { COLORS, FONTS, RADIUS, TYPE } from '../src/theme';
import { useAuth } from '../src/stores/auth';
import { onboardingApi } from '../src/lib/api';

/**
 * The Hero's Call. Returning users are routed straight into their rhythm.
 */
export default function WelcomeScreen() {
  const booted = useAuth((s) => s.booted);
  const user = useAuth((s) => s.user);

  useEffect(() => {
    if (!booted || !user) return;
    (async () => {
      try {
        const status = await onboardingApi.status();
        if (!status.hasTriage) {
          router.replace('/onboarding/triage');
        } else {
          router.replace('/(tabs)/home');
        }
      } catch {
        router.replace('/(tabs)/home');
      }
    })();
  }, [booted, user]);

  return (
    <Screen scroll={false} center>
      <View style={styles.content}>
        <MotiView from={{ opacity: 0, translateY: 16 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 18 }}>
          <BreathingAura size={230} />
        </MotiView>

        <MotiView from={{ opacity: 0, translateY: 14 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', delay: 200, damping: 18 }}>
          <Text style={styles.headline}>
            Your body holds an endless reservoir of power.{'\n'}Let's clear what stands in the way.
          </Text>
          <Text style={styles.subtext}>A daily rhythm of traditional herbs, clean nourishment, and mental stillness.</Text>
        </MotiView>

        <MotiView from={{ opacity: 0, translateY: 14 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', delay: 380, damping: 18 }} style={styles.ctaWrap}>
          <PrimaryButton label="Begin My Alignment" onPress={() => router.push('/onboarding/plan')} />
          <Pressable onPress={() => router.push('/onboarding/account?mode=signin')} style={styles.signin}>
            <Text style={styles.signinText}>I already walk this path - sign in</Text>
          </Pressable>
        </MotiView>

        <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 600 }}>
          <Text style={styles.footnote}>
            Not a miracle cure - a steady rhythm. Safety checks guide every step, and your data stays yours.
          </Text>
        </MotiView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 26, maxWidth: 480, width: '100%', alignSelf: 'center' },
  headline: { ...TYPE.h1, textAlign: 'center', fontSize: 26, lineHeight: 34 },
  subtext: { ...TYPE.body, textAlign: 'center', marginTop: 10 },
  ctaWrap: { width: '100%', gap: 14, marginTop: 10, alignItems: 'center' },
  signin: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
  signinText: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.sage },
  footnote: { ...TYPE.small, textAlign: 'center', paddingHorizontal: 12 },
});
