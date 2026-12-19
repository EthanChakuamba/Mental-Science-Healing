import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, CormorantGaramond_600SemiBold, CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import * as Notifications from 'expo-notifications';
import { useAuth } from '../src/stores/auth';
import { initDb } from '../src/lib/db';
import { startOfflineSync } from '../src/lib/offline';
import { setSessionExpiredHandler } from '../src/lib/api';
import { router } from 'expo-router';

/** Calm default: notifications show an alert while the app is foregrounded. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function RootLayout() {
  const bootstrap = useAuth((s) => s.bootstrap);
  const signOut = useAuth((s) => s.signOut);

  const [fontsLoaded] = useFonts({
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    (async () => {
      await initDb().catch(() => {});
      await bootstrap();
      startOfflineSync();
      setSessionExpiredHandler(() => {
        signOut();
        router.replace('/');
      });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PWA service worker (web only)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Deep link from the 6:30 PM evening reminder (and any future pushes).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = (response.notification.request.content.data as any)?.route;
      if (typeof route === 'string' && route.length > 0) {
        router.push(route as any);
      }
    });
    return () => sub.remove();
  }, []);

  if (!fontsLoaded) {
    return <View style={styles.splash} />;
  }

  return (
    <GestureHandlerRootView style={styles.flex}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F5F2EB' } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding/plan" />
        <Stack.Screen name="onboarding/account" />
        <Stack.Screen name="onboarding/triage" />
        <Stack.Screen name="onboarding/gentle-locked" />
        <Stack.Screen name="onboarding/tier" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scanner" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="herb/[id]" />
        <Stack.Screen name="player/[id]" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        <Stack.Screen name="healer" options={{ presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  splash: { flex: 1, backgroundColor: '#1B3B2B' },
});
