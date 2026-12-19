import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import LottieView from 'lottie-react-native';
import Screen from '../../src/components/Screen';
import PrimaryButton from '../../src/components/PrimaryButton';
import { COLORS, FONTS, TYPE } from '../../src/theme';
import { useAuth } from '../../src/stores/auth';

/**
 * The calming shield/leaf transition when locking into Gentle Nourishment Mode.
 * Lottie pulse animation + clear, kind framing: safety is not a setback.
 */
export default function GentleLockedScreen() {
  const user = useAuth((s) => s.user);

  useEffect(() => {
    // The server has already locked gentle mode; refresh the cached profile.
    useAuth.getState().refreshUser();
  }, []);

  return (
    <Screen scroll={false} center>
      <View style={styles.content}>
        <MotiView from={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}>
          <LottieView
            source={require('../../assets/animations/calm-shield.json')}
            autoPlay
            loop
            style={styles.lottie}
          />
        </MotiView>

        <Text style={styles.title}>Gentle Nourishment Mode</Text>
        <Text style={styles.body}>
          {`Your safety check showed something we take seriously, so this path now moves at your pace:

- Hydration, ripe fruit, gentle salads and safe nutritional herbs
- Intense fasting timers are locked away
- Potent purgative herbs are hidden from your dispensary

This is not a smaller path - it is the right one for you. Healing takes patience, and yours is protected.`}
        </Text>

        <Text style={styles.notice}>
          Please review this mode with your healthcare provider - especially alongside any medication.
        </Text>

        <PrimaryButton label="Enter My Gentle Rhythm" onPress={() => router.replace('/(tabs)/home')} />
        <Text style={styles.foot}>{user?.name ? `Welcome, ${user.name.split(' ')[0]}.` : ''}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 18, maxWidth: 460 },
  lottie: { width: 180, height: 180 },
  title: { ...TYPE.h1, textAlign: 'center' },
  body: { ...TYPE.body, textAlign: 'left' },
  notice: { ...TYPE.small, textAlign: 'center', color: COLORS.terracotta },
  foot: { ...TYPE.small, textAlign: 'center' },
});
