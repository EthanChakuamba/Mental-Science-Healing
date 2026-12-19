import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../src/components/Screen';
import { COLORS, FONTS, RADIUS, TYPE } from '../src/theme';
import PaywallModal from '../src/components/PaywallModal';
import { useAuth, tierAtLeast } from '../src/stores/auth';

/** Full paywall route (also opened as a modal from screens). */
export default function PaywallScreen() {
  const user = useAuth((s) => s.user);
  const isPremium = tierAtLeast(user, 'premium');
  const [modal, setModal] = useState(true);

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.backRow}>
        <Ionicons name="chevron-back" size={22} color={COLORS.forest} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <Text style={styles.title}>Unlock your full path</Text>
      <Text style={styles.sub}>
        The free tier gives you the daily quote, three philosophy lessons, the rhythm clock, one sample meditation and
        your hydration counter. Everything deeper opens from here.
      </Text>

      <View style={styles.tiersWrap}>
        {[
          {
            icon: 'leaf' as const,
            title: 'Herb Buyer Access',
            body: 'Unlock via the QR or voucher code printed on your herbal package (30 days per batch). Adds the scanner, full herb profiles & dosage guides, your personalized safety checker, and the V = P - O tracker.',
            unlocked: tierAtLeast(user, 'herb_buyer'),
            color: COLORS.sage,
          },
          {
            icon: 'diamond' as const,
            title: 'Inner Circle Mastery',
            body: 'Monthly $9.99 or annual $79.99. The full meditative audio studio, offline downloads, multi-month vitality analytics & milestone badges, full tier customization with scheduled reminders, and the direct Healer Q&A box.',
            unlocked: isPremium,
            color: COLORS.gold,
          },
        ].map((tier, i) => (
          <MotiView key={tier.title} from={{ opacity: 0, translateY: 14 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', delay: i * 90 }} style={styles.tierCard}>
            <View style={styles.tierHeader}>
              <Ionicons name={tier.icon} size={20} color={tier.color} />
              <Text style={styles.tierTitle}>{tier.title}</Text>
              {tier.unlocked && (
                <View style={styles.unlockedChip}>
                  <Ionicons name="checkmark" size={13} color={COLORS.success} />
                  <Text style={styles.unlockedText}>Active</Text>
                </View>
              )}
            </View>
            <Text style={styles.tierBody}>{tier.body}</Text>
          </MotiView>
        ))}
      </View>

      <PaywallModal
        visible={modal}
        onClose={() => {
          setModal(false);
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  backText: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.sage },
  title: { ...TYPE.h1, marginTop: 6 },
  sub: { ...TYPE.body, marginTop: 6 },
  tiersWrap: { marginTop: 16, gap: 12 },
  tierCard: { backgroundColor: COLORS.white, borderRadius: RADIUS.lg, padding: 16, gap: 8 },
  tierHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tierTitle: { ...TYPE.h3, flex: 1 },
  unlockedChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.sageMist, borderRadius: RADIUS.pill, paddingHorizontal: 8, paddingVertical: 4 },
  unlockedText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.success },
  tierBody: { ...TYPE.small },
});
