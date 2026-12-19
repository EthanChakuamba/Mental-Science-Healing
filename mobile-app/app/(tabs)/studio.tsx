import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native';
import { router } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import PrimaryButton from '../../src/components/PrimaryButton';
import TierGate from '../../src/components/TierGate';
import EmptyState from '../../src/components/EmptyState';
import { SkeletonList } from '../../src/components/Skeleton';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { audioApi, type AudioLesson } from '../../src/lib/api';
import { useAuth, tierAtLeast } from '../../src/stores/auth';
import { usePlayer } from '../../src/stores/player';
import { cacheGet, cacheSet, getDownloadedAudio, listDownloadedAudio, registerDownloadedAudio, removeDownloadedAudio } from '../../src/lib/db';
import { CATEGORY_LABELS, formatMinutes } from '../../src/lib/format';

const CATEGORIES = ['all', 'morning_alignment', 'emotional_clearing', 'evening_sleep', 'mental_science'] as const;

/**
 * Module D: Mental Science & Meditative Audio Studio.
 * Free sample streams; Inner Circle unlocks the full library + downloads.
 */
export default function StudioScreen() {
  const user = useAuth((s) => s.user);
  const isPremium = tierAtLeast(user, 'premium');
  const [lessons, setLessons] = useState<AudioLesson[] | null>(null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('all');
  const [downloads, setDownloads] = useState<Record<string, boolean>>({});
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await audioApi.list();
      setLessons(data.lessons);
      await cacheSet('audio-list', data.lessons);
    } catch {
      const cached = await cacheGet<AudioLesson[]>('audio-list');
      if (cached) setLessons(cached);
    }
    try {
      const rows = await listDownloadedAudio();
      const map: Record<string, boolean> = {};
      for (const r of rows) map[r.lesson_id] = true;
      setDownloads(map);
    } catch {
      // web / no db
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, user?.accessTier]);

  const play = async (lesson: AudioLesson) => {
    if (lesson.locked) {
      router.push('/paywall');
      return;
    }
    await usePlayer.getState().playTrack(lesson);
    router.push(`/player/${lesson.id}`);
  };

  const download = async (lesson: AudioLesson) => {
    if (Platform_isWeb()) return;
    setDownloading(lesson.id);
    setError('');
    try {
      const { url } = await audioApi.downloadUrl(lesson.id);
      const fileUri = `${(FileSystem as any).documentDirectory ?? ''}audio-${lesson.id}.mp3`;
      const res = await FileSystem.downloadAsync(url, fileUri);
      if (res.status === 200) {
        await registerDownloadedAudio(lesson.id, lesson.title, res.uri, lesson.durationSec);
        setDownloads((d) => ({ ...d, [lesson.id]: true }));
      } else {
        setError('Download failed - please try again.');
      }
    } catch (err: any) {
      setError(err.message ?? 'Download failed.');
    } finally {
      setDownloading(null);
    }
  };

  const remove = async (lesson: AudioLesson) => {
    try {
      const row = await getDownloadedAudio(lesson.id);
      if (row && !Platform_isWeb()) {
        await FileSystem.deleteAsync(row.local_uri, { idempotent: true });
      }
      await removeDownloadedAudio(lesson.id);
      setDownloads((d) => ({ ...d, [lesson.id]: false }));
    } catch {
      // best-effort cleanup
    }
  };

  const filtered = (lessons ?? []).filter((l) => category === 'all' || l.category === category);

  return (
    <Screen>
      <Text style={styles.title}>Audio Studio</Text>
      <Text style={styles.sub}>Guided alignment, emotional clearing, sleep and mental science teachings.</Text>

      <View style={styles.chips}>
        {CATEGORIES.map((c) => (
          <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipActive]}>
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c === 'all' ? 'All' : CATEGORY_LABELS[c] ?? c}</Text>
          </Pressable>
        ))}
      </View>

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      {!lessons ? (
        <SkeletonList count={3} height={92} />
      ) : filtered.length === 0 ? (
        <EmptyState title="Nothing here yet" message="New teachings arrive with each season of the path." />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(l) => l.id}
          scrollEnabled={false}
          contentContainerStyle={styles.list}
          renderItem={({ item, index }) => (
            <MotiView from={{ opacity: 0, translateY: 12 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', delay: index * 50, damping: 18 }}>
              <View style={[styles.track, item.locked && styles.trackLocked]}>
                <Pressable onPress={() => play(item)} style={styles.trackMain} accessibilityRole="button">
                  <View style={[styles.trackIcon, { backgroundColor: item.locked ? COLORS.sandDeep : COLORS.forest }]}>
                    <Ionicons name={item.locked ? 'lock-closed' : 'play'} size={18} color={COLORS.sand} />
                  </View>
                  <View style={styles.trackMeta}>
                    <Text style={styles.trackTitle}>{item.title}</Text>
                    <Text style={styles.trackSub}>
                      {CATEGORY_LABELS[item.category] ?? item.category} · {formatMinutes(item.durationSec)}
                      {item.requiredTier === 'free' ? ' · free sample' : ''}
                    </Text>
                  </View>
                </Pressable>
                {!item.locked && item.canDownloadOffline && !downloads[item.id] && (
                  <Pressable onPress={() => download(item)} style={styles.dlBtn} accessibilityLabel="Download for offline">
                    {downloading === item.id ? <Ionicons name="hourglass" size={18} color={COLORS.sage} /> : <Ionicons name="cloud-download" size={18} color={COLORS.sage} />}
                  </Pressable>
                )}
                {!item.locked && downloads[item.id] && (
                  <Pressable onPress={() => remove(item)} style={styles.dlBtn} accessibilityLabel="Remove download">
                    <Ionicons name="checkmark-done" size={18} color={COLORS.success} />
                  </Pressable>
                )}
              </View>
            </MotiView>
          )}
        />
      )}

      {!isPremium && (
        <TierGate
          title="The full studio"
          message="The 5-minute Morning Alignment sample is free. Inner Circle Mastery unlocks every guided meditation, sleep track, Ho'oponopono clearing and mental science lesson - with offline downloads."
          ctaLabel="Unlock the Studio"
          onCta={() => router.push('/paywall')}
        />
      )}
    </Screen>
  );
}

function Platform_isWeb(): boolean {
  return typeof navigator !== 'undefined' && typeof document !== 'undefined';
}

const styles = StyleSheet.create({
  title: { ...TYPE.h1, marginTop: 8 },
  sub: { ...TYPE.body, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: {
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 38,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  chipText: { fontFamily: FONTS.medium, fontSize: 12.5, color: COLORS.muted },
  chipTextActive: { color: COLORS.sand },
  error: { ...TYPE.small, color: COLORS.terracotta, marginTop: 8 },
  list: { marginTop: 16, gap: 10 },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 6,
  },
  trackLocked: { opacity: 0.75 },
  trackMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  trackIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  trackMeta: { flex: 1 },
  trackTitle: { fontFamily: FONTS.semibold, fontSize: 14.5, color: COLORS.forest },
  trackSub: { fontFamily: FONTS.body, fontSize: 11.5, color: COLORS.muted, marginTop: 2 },
  dlBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
