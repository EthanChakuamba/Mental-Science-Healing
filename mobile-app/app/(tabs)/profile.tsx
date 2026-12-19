import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, Switch, Alert, Share, Platform } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import PrimaryButton from '../../src/components/PrimaryButton';
import PaywallModal from '../../src/components/PaywallModal';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { useAuth, tierAtLeast } from '../../src/stores/auth';
import { authApi, herbsApi } from '../../src/lib/api';
import { setSetting, getSetting } from '../../src/lib/db';
import { formatExpiry } from '../../src/lib/format';

const TIER_LABELS: Record<string, string> = {
  free: 'Free Explorer',
  herb_buyer: 'Herb Buyer Access',
  premium: 'Inner Circle Mastery',
};

/** Account, tier, safety flags, reminder scheduling and sign-out. */
export default function ProfileScreen() {
  const user = useAuth((s) => s.user);
  const healthFlags = useAuth((s) => s.healthFlags);
  const signOut = useAuth((s) => s.signOut);
  const refreshUser = useAuth((s) => s.refreshUser);
  const [paywall, setPaywall] = useState(false);
  const [reminderOn, setReminderOn] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    (async () => {
      const saved = await getSetting('evening_reminder_enabled');
      setReminderOn(saved === 'true');
    })();
  }, []);

  const toggleReminder = async (value: boolean) => {
    setReminderOn(value);
    await setSetting('evening_reminder_enabled', String(value));
    try {
      if (value) {
        const granted = await requestNotificationPermission();
        if (!granted) {
          setNotice('Notifications are not permitted on this device.');
          setReminderOn(false);
          await setSetting('evening_reminder_enabled', 'false');
          return;
        }
        await scheduleEveningReminder();
        setNotice('Reminder set: finish eating by 7:00 PM (notified at 6:30 PM).');
      } else {
        await cancelEveningReminder();
        setNotice('Evening reminder cancelled.');
      }
    } catch (err: any) {
      setNotice(err?.message ?? 'Could not update the reminder.');
    }
  };

  const doSignOut = () => {
    Alert.alert('Sign out', 'Leave the path for now? Your rhythm will be here when you return.', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/');
        },
      },
    ]);
  };

  const shareApp = async () => {
    const message = 'I am walking the Mucusless & Mental Science path - a daily rhythm of herbs, fruit, greens and stillness.';
    if (Platform.OS === 'web') {
      const nav = navigator as any;
      if (nav.share) {
        try {
          await nav.share({ text: message });
          return;
        } catch {
          // cancelled - fall through
        }
      }
      Alert.alert('Share', message);
      return;
    }
    await Share.share({ message });
  };

  if (!user) return null;

  const flagsList = healthFlags
    ? Object.entries(healthFlags)
        .filter(([k, v]) => k !== 'medical_notice_ack' && Boolean(v))
        .map(([k]) => k.replace(/_/g, ' '))
    : [];

  return (
    <Screen>
      <Text style={styles.title}>You</Text>

      <MotiView style={styles.userCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user.name?.[0]?.toUpperCase() ?? 'H'}</Text>
        </View>
        <View style={styles.userMeta}>
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>
        </View>
        <View style={styles.tierBadge}>
          <Text style={styles.tierBadgeText}>{TIER_LABELS[user.accessTier]}</Text>
          {user.accessTier !== 'free' && (
            <Text style={styles.tierExpiry}>{formatExpiry(user.tierExpiryDate)}</Text>
          )}
        </View>
      </MotiView>

      {notice !== '' && <Text style={styles.notice}>{notice}</Text>}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Membership</Text>
        <Pressable style={styles.row} onPress={() => { refreshUser(); setPaywall(true); }}>
          <Ionicons name="diamond" size={20} color={COLORS.gold} />
          <Text style={styles.rowText}>{user.accessTier === 'premium' ? 'Manage Inner Circle subscription' : 'Upgrade - Inner Circle Mastery'}</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
        </Pressable>
        {user.accessTier !== 'premium' && (
          <Pressable style={styles.row} onPress={() => { refreshUser(); setPaywall(true); }}>
            <Ionicons name="qr-code" size={20} color={COLORS.sage} />
            <Text style={styles.rowText}>Redeem package voucher (Herb Buyer)</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </Pressable>
        )}
        {tierAtLeast(user, 'premium') && (
          <Pressable style={styles.row} onPress={() => router.push('/healer')}>
            <Ionicons name="chatbubble-ellipses" size={20} color={COLORS.sage} />
            <Text style={styles.rowText}>Healer Q&A</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </Pressable>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Daily rhythm</Text>
        <View style={styles.row}>
          <Ionicons name="notifications" size={20} color={COLORS.sage} />
          <Text style={styles.rowText}>6:30 PM finish-eating reminder</Text>
          <Switch
            value={reminderOn}
            onValueChange={toggleReminder}
            trackColor={{ false: COLORS.sageLight, true: COLORS.sage }}
            thumbColor={COLORS.white}
          />
        </View>
        {user.accessTier === 'premium' && (
          <Text style={styles.rowNote}>Inner Circle members can request custom reminder times from the healer.</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Safety profile</Text>
        {flagsList.length === 0 ? (
          <Text style={styles.rowNote}>All safety flags are "No" - the full protocol path is open to you.</Text>
        ) : (
          <>
            <View style={styles.flagsWrap}>
              {flagsList.map((f) => (
                <View key={f} style={styles.flagChip}>
                  <Text style={styles.flagChipText}>{f}</Text>
                </View>
              ))}
            </View>
            {user.isGentleMode && (
              <Text style={styles.rowNote}>Gentle Nourishment Mode is active: fasting locked, potent herbs hidden.</Text>
            )}
          </>
        )}
        <Pressable
          style={styles.row}
          onPress={() =>
            Alert.alert(
              'Update safety info',
              'Your triage answers shape the whole app. Re-run the safety check from onboarding any time your situation changes - it takes two minutes.',
              [{ text: 'OK' }]
            )
          }
        >
          <Ionicons name="medkit" size={20} color={COLORS.sage} />
          <Text style={styles.rowText}>How my safety check is used</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About & care</Text>
        <Pressable style={styles.row} onPress={shareApp}>
          <Ionicons name="share-social" size={20} color={COLORS.sage} />
          <Text style={styles.rowText}>Share this path with someone</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
        </Pressable>
        <Text style={styles.disclaimer}>
          This app offers traditional wellness practices, not medical treatment. It does not diagnose, treat or cure any
          condition. If you ever feel unwell on this path, stop and consult a qualified healthcare professional.
        </Text>
      </View>

      <PrimaryButton label="Sign Out" onPress={doSignOut} variant="ghost" />
      <Text style={styles.version}>Mucusless & Mental Science Healing · v1.0.0</Text>

      <PaywallModal visible={paywall} onClose={() => { setPaywall(false); refreshUser(); }} />
    </Screen>
  );
}

async function requestNotificationPermission(): Promise<boolean> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    if (!existing.canAskAgain) return false;
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false; // web has no expo-notifications
  }
}

async function scheduleEveningReminder(): Promise<void> {
  await cancelEveningReminder();
  await Notifications.setNotificationChannelAsync('rhythm', {
    name: 'Daily Rhythm',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: COLORS.forest,
  });
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'The evening window is closing',
      body: 'A gentle nudge: finish your salad before 7:00 PM and let the overnight renewal begin.',
      data: { route: '/(tabs)/home' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 18,
      minute: 30,
      channelId: 'rhythm',
    },
  });
}

async function cancelEveningReminder(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
}

const styles = StyleSheet.create({
  title: { ...TYPE.h1, marginTop: 8 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 14,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.forest, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONTS.serif, fontSize: 22, color: COLORS.sand },
  userMeta: { flex: 1 },
  userName: { ...TYPE.h3 },
  userEmail: { ...TYPE.small },
  tierBadge: { alignItems: 'flex-end' },
  tierBadgeText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.forest, backgroundColor: COLORS.goldSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.pill, overflow: 'hidden' },
  tierExpiry: { ...TYPE.small, marginTop: 4 },
  notice: { ...TYPE.small, color: COLORS.sage, marginTop: 10 },
  section: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginTop: 14,
  },
  sectionTitle: { ...TYPE.label, textTransform: 'uppercase', marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 48 },
  rowText: { ...TYPE.body, flex: 1 },
  rowNote: { ...TYPE.small, marginTop: 4 },
  flagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  flagChip: { backgroundColor: COLORS.terracottaSoft, borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 5 },
  flagChipText: { fontFamily: FONTS.medium, fontSize: 11, color: COLORS.terracotta },
  disclaimer: { ...TYPE.small, marginTop: 8 },
  version: { ...TYPE.small, textAlign: 'center', marginTop: 14 },
});
