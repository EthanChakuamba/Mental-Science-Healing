import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, TYPE } from '../theme';
import PrimaryButton from './PrimaryButton';

type Props = {
  title: string;
  message: string;
  ctaLabel?: string;
  onCta?: () => void;
};

/** Clean, non-intrusive lock overlay for tier-gated content. */
export default function TierGate({ title, message, ctaLabel = 'Unlock', onCta }: Props) {
  return (
    <View style={styles.wrap}>
      <MotiView from={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }} style={styles.card}>
        <View style={styles.iconWrap}>
          <Ionicons name="lock-closed" size={24} color={COLORS.gold} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        {onCta && <PrimaryButton label={ctaLabel} onPress={onCta} variant="gold" small />}
      </MotiView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 20 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.goldSoft,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...TYPE.h2, textAlign: 'center' },
  message: { ...TYPE.body, textAlign: 'center' },
});
