import React from 'react';
import { Pressable, Text, View, StyleSheet, Platform } from 'react-native';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, router } from 'expo-router';
import { COLORS, FONTS, RADIUS } from '../theme';
import { usePlayer } from '../stores/player';
import { formatDuration } from '../lib/format';

/**
 * Persistent mini-player: breathing soundwave rings sync to playback, and a
 * spring transition carries it into the full-screen player on tap.
 * Rendered inside the (tabs) layout so it hides on non-tab screens.
 */
export default function MiniPlayer() {
  const { track, playing, positionMillis, durationMillis, loading, toggle, stop } = usePlayer();
  const insets = useSafeAreaInsets();
  const pathname = usePathname() || '';

  if (!track) return null;
  // Hide inside the full player screen itself.
  if (pathname.includes('/player/')) return null;

  const progress = durationMillis > 0 ? Math.min(1, positionMillis / durationMillis) : 0;

  return (
    <View style={[styles.wrap, { bottom: 64 + insets.bottom }]}>
      <MotiView from={{ translateY: 80, opacity: 0 }} animate={{ translateY: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 22 }}>
        <Pressable
          onPress={() => router.push(`/player/${track.id}`)}
          style={({ pressed }) => [styles.bar, pressed && { transform: [{ scale: 0.985 }] }]}
          accessibilityRole="button"
        >
          {/* breathing rings synced to playback state */}
          <View style={styles.ringsWrap}>
            {playing &&
              [0, 1, 2].map((i) => (
                <MotiView
                  key={i}
                  from={{ scale: 0.9, opacity: 0.5 }}
                  animate={{ scale: 1.5, opacity: 0 }}
                  transition={{ type: 'timing', duration: 2400, delay: i * 800, loop: true, repeatReverse: false }}
                  style={styles.ring}
                />
              ))}
            <View style={styles.thumb}>
              <Ionicons name="musical-notes" size={18} color={COLORS.sand} />
            </View>
          </View>

          <View style={styles.meta}>
            <Text style={styles.title} numberOfLines={1}>
              {loading ? 'Preparing...' : track.title}
            </Text>
            <View style={styles.progressTrack}>
              <MotiView animate={{ width: `${Math.round(progress * 100)}%` }} transition={{ type: 'timing', duration: 400 }} style={styles.progressFill} />
            </View>
          </View>

          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              toggle();
            }}
            style={styles.playButton}
            accessibilityLabel={playing ? 'Pause' : 'Play'}
          >
            <Ionicons name={playing ? 'pause' : 'play'} size={20} color={COLORS.sand} />
          </Pressable>
          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              stop();
            }}
            style={styles.closeButton}
            accessibilityLabel="Stop and close player"
          >
            <Ionicons name="close" size={16} color={COLORS.muted} />
          </Pressable>
        </Pressable>
      </MotiView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.forest,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 12,
    ...Platform.select({
      ios: { shadowColor: COLORS.forestDeep, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
      android: { elevation: 6 },
    }),
  },
  ringsWrap: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: COLORS.sageLight },
  thumb: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.forestSoft, alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1 },
  title: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.sand },
  progressTrack: { height: 3, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2, marginTop: 6 },
  progressFill: { height: 3, backgroundColor: COLORS.gold, borderRadius: 2 },
  playButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.forestSoft, alignItems: 'center', justifyContent: 'center' },
  closeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
