import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Switch } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Easing } from 'react-native-reanimated';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { usePlayer } from '../../src/stores/player';
import { formatDuration } from '../../src/lib/format';

const SLEEP_OPTIONS = [10, 20, 30] as const;

/** Full-screen player: breathing rings, 15s skips, sleep timer, transcript. */
export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { track, playing, positionMillis, durationMillis, loading, error, toggle, seekBy, seekTo, startSleepTimer, sleepTimer } = usePlayer();
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    if (!track) {
      router.back();
    }
  }, [track]);

  if (!track) return null;

  const progress = durationMillis > 0 ? Math.min(1, positionMillis / durationMillis) : 0;

  return (
    <View style={styles.root}>
      <LinearGradient colors={[COLORS.nightSky, COLORS.forestDeep, COLORS.forest]} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safe}>
        {/* header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.chevronBtn} accessibilityLabel="Minimize player">
            <Ionicons name="chevron-down" size={26} color={COLORS.sand} />
          </Pressable>
          <Text style={styles.headerTitle}>Now playing</Text>
          <View style={styles.sleepChip}>
            <Text style={styles.sleepChipText}>{sleepTimer.minutes ? `${sleepTimer.minutes}m` : 'timer'}</Text>
          </View>
        </View>

        {/* breathing rings synced to playback */}
        <View style={styles.ringsArea}>
          <View style={styles.ringsWrap}>
            {playing &&
              [0, 1, 2, 3].map((i) => (
                <MotiView
                  key={`${i}-${playing ? 'on' : 'off'}`}
                  from={{ scale: 0.55, opacity: 0.4 }}
                  animate={{ scale: 1.25, opacity: 0 }}
                  transition={{ type: 'timing', duration: 3000, delay: i * 750, loop: true, repeatReverse: false }}
                  style={styles.ring}
                />
              ))}
            <MotiView
              from={{ scale: 0.94 }}
              animate={{ scale: playing ? 1.08 : 1 }}
              transition={{ type: 'timing', duration: 2800, loop: playing, repeatReverse: playing, easing: Easing.linear }}
              style={styles.core}
            >
              <Ionicons name="leaf" size={64} color={COLORS.sageLight} />
            </MotiView>
          </View>
          <Text style={styles.title}>{track.title}</Text>
          <Text style={styles.category}>{track.title.length > 0 ? 'Mental Science & Meditation Studio' : ''}</Text>
        </View>

        {/* progress */}
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            <MotiView animate={{ width: `${Math.round(progress * 100)}%` }} transition={{ type: 'timing', duration: 450 }} style={styles.progressFill} />
          </View>
          <View style={styles.timesRow}>
            <Text style={styles.time}>{formatDuration(positionMillis / 1000)}</Text>
            <Text style={styles.time}>{formatDuration(durationMillis / 1000)}</Text>
          </View>
        </View>

        {/* controls */}
        <View style={styles.controls}>
          <Pressable onPress={() => seekBy(-15)} style={styles.skipBtn} accessibilityLabel="Back 15 seconds">
            <Ionicons name="play-back" size={30} color={COLORS.sand} />
            <Text style={styles.skipText}>15</Text>
          </Pressable>
          <Pressable onPress={toggle} style={styles.playBtn} accessibilityLabel={playing ? 'Pause' : 'Play'}>
            <MotiView key={`${playing}`} from={{ scale: 0.85 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
              {loading ? (
                <Ionicons name="hourglass" size={34} color={COLORS.sand} />
              ) : (
                <Ionicons name={playing ? 'pause' : 'play'} size={34} color={COLORS.sand} />
              )}
            </MotiView>
          </Pressable>
          <Pressable onPress={() => seekBy(15)} style={styles.skipBtn} accessibilityLabel="Forward 15 seconds">
            <Ionicons name="play-forward" size={30} color={COLORS.sand} />
            <Text style={styles.skipText}>15</Text>
          </Pressable>
        </View>

        {/* sleep timer */}
        <View style={styles.sleepRow}>
          <Text style={styles.sleepLabel}>Sleep timer</Text>
          {SLEEP_OPTIONS.map((m) => (
            <Pressable
              key={m}
              onPress={() => startSleepTimer(sleepTimer.minutes === m ? null : m)}
              style={[styles.sleepBtn, sleepTimer.minutes === m && styles.sleepBtnActive]}
            >
              <Text style={[styles.sleepBtnText, sleepTimer.minutes === m && styles.sleepBtnTextActive]}>{m}m</Text>
            </Pressable>
          ))}
          {sleepTimer.minutes !== null && (
            <Pressable onPress={() => startSleepTimer(null)}>
              <Text style={styles.sleepOff}>off</Text>
            </Pressable>
          )}
        </View>

        {/* transcript viewer */}
        {track.transcript ? (
          <View style={styles.transcriptSection}>
            <View style={styles.transcriptRow}>
              <Text style={styles.transcriptLabel}>Transcript</Text>
              <Switch
                value={showTranscript}
                onValueChange={setShowTranscript}
                trackColor={{ false: COLORS.sageLight, true: COLORS.sage }}
                thumbColor={COLORS.white}
              />
            </View>
            {showTranscript && (
              <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }} style={styles.transcriptBox}>
                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 190 }}>
                  <Text style={styles.transcriptText}>{track.transcript}</Text>
                </ScrollView>
              </MotiView>
            )}
          </View>
        ) : null}

        {error && <Text style={styles.error}>{error}</Text>}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  chevronBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...TYPE.small, color: COLORS.sageLight, textTransform: 'uppercase', letterSpacing: 1.5 },
  sleepChip: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 6 },
  sleepChipText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.sand },
  ringsArea: { alignItems: 'center', marginTop: 24, gap: 14 },
  ringsWrap: { width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 1.5, borderColor: COLORS.sageLight },
  core: {
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(122,154,130,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(185,205,187,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: FONTS.serif, fontSize: 26, color: COLORS.sand, textAlign: 'center' },
  category: { ...TYPE.small, color: COLORS.sageLight },
  progressWrap: { marginTop: 22 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  progressFill: { height: 5, backgroundColor: COLORS.gold },
  timesRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  time: { fontFamily: FONTS.body, fontSize: 12, color: COLORS.sageLight },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 44, marginTop: 26 },
  skipBtn: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  skipText: { fontFamily: FONTS.semibold, fontSize: 10, color: COLORS.sand, position: 'absolute', bottom: 9 },
  playBtn: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.sage,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.forestDeep,
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  sleepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 24 },
  sleepLabel: { ...TYPE.small, color: COLORS.sageLight, marginRight: 4 },
  sleepBtn: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', borderRadius: RADIUS.pill, paddingHorizontal: 14, paddingVertical: 7 },
  sleepBtnActive: { backgroundColor: COLORS.sage, borderColor: COLORS.sage },
  sleepBtnText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.sand },
  sleepBtnTextActive: { color: COLORS.forestDeep },
  sleepOff: { fontFamily: FONTS.medium, fontSize: 12, color: COLORS.sageLight, paddingHorizontal: 6 },
  transcriptSection: { marginTop: 20 },
  transcriptRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  transcriptLabel: { ...TYPE.label, color: COLORS.sageLight },
  transcriptBox: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: RADIUS.md, padding: 14, marginTop: 8 },
  transcriptText: { fontFamily: FONTS.body, fontSize: 13.5, lineHeight: 21, color: COLORS.sand },
  error: { ...TYPE.small, color: COLORS.terracotta, textAlign: 'center', marginTop: 12 },
});
