import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, TYPE } from '../theme';
import PrimaryButton from './PrimaryButton';

type Props = {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  ctaLabel?: string;
  onCta?: () => void;
};

/** Hero-framed empty state: the user is reclaiming their natural power. */
export default function EmptyState({ icon = 'leaf', title, message, ctaLabel, onCta }: Props) {
  return (
    <View style={styles.wrap}>
      <MotiView from={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 16 }} style={styles.iconWrap}>
        <Ionicons name={icon} size={30} color={COLORS.sage} />
      </MotiView>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {ctaLabel && onCta && <PrimaryButton label={ctaLabel} onPress={onCta} small />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24, gap: 10 },
  iconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.sageMist, alignItems: 'center', justifyContent: 'center' },
  title: { ...TYPE.h2, textAlign: 'center' },
  message: { ...TYPE.body, textAlign: 'center', marginBottom: 8 },
});
