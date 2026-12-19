import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { useRouter, router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import WindowSky from '../../src/components/WindowSky';
import WaterCounter from '../../src/components/WaterCounter';
import LogRippleButton from '../../src/components/LogRippleButton';
import { SkeletonCard } from '../../src/components/Skeleton';
import EmptyState from '../../src/components/EmptyState';
import { COLORS, FONTS, RADIUS, TYPE, type WindowKey } from '../../src/theme';
import { useAuth } from '../../src/stores/auth';
import { rhythmApi } from '../../src/lib/api';
import { submitAction, flushQueue, onConnectivityChange } from '../../src/lib/offline';
import { WINDOW_META, WINDOW_ORDER, currentWindowKey, greetingFor } from '../../src/lib/rhythm';
import { shareQuote } from '../../src/lib/format';
import { usePlayer } from '../../src/stores/player';
import { audioApi } from '../../src/lib/api';

type Today = {
  date: string;
  currentWindow: WindowKey;
  windows: { key: string; label: string; hours: string; essence: string }[];
  recommended: { morningTeas: any[]; eveningHerbs: any[]; saladGreens: any[] };
  fruitGuide: string[];
  hydration: { cups: number; goal: number };
  actions: Record<string, boolean>;
  quote: { quote_text: string; author_or_theme: string } | null;
  isGentleMode: boolean;
  advisories: { flag: string; message: string }[];
};

/**
 * Module A: The Daily Rhythm Engine (Home Dashboard).
 * Dynamically switches the active window card by local device clock, with
 * ambient sky gradients, liquid hydration, and one-tap botanical logging.
 */
export default function HomeScreen() {
  const user = useAuth((s) => s.user);
  const [today, setToday] = useState<Today | null>(null);
  const [windowKey, setWindowKey] = useState<WindowKey>(currentWindowKey());
  const [refreshing, setRefreshing] = useState(false);
  const [pendingSync, setPendingSync] = useState(false);
  const routerNav = useRouter();

  const load = useCallback(async () => {
    try {
      const data = (await rhythmApi.today()) as Today;
      setToday(data);
      setWindowKey(currentWindowKey());
    } catch {
      // offline: keep whatever is cached; the clock still drives the windows
    }
  }, []);

  useEffect(() => {
    load();
    const clock = setInterval(() => setWindowKey(currentWindowKey()), 60 * 1000);
    const unsub = onConnectivityChange(async (online) => {
      if (online) {
        const pushed = await flushQueue();
        setPendingSync(false);
        if (pushed > 0) load();
      } else {
        setPendingSync(true);
      }
    });
    return () => {
      clearInterval(clock);
      unsub();
    };
  }, [load]);

  const logAction = async (action: 'morning_tea' | 'midday_fruit' | 'evening_salad' | 'evening_stillness') => {
    // optimistic update, offline-safe
    setToday((t) => (t ? { ...t, actions: { ...t.actions, [action]: true } } : t));
    await submitAction('rhythm_log', { action }, () => rhythmApi.log(action));
    load();
  };

  const addWater = async () => {
    setToday((t) => (t ? { ...t, hydration: { ...t.hydration, cups: t.hydration.cups + 1 } } : t));
    await submitAction('water_cup', {}, () => rhythmApi.water());
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await flushQueue();
    await load();
    setRefreshing(false);
  };

  const playSleepMeditation = async () => {
    try {
      const { lessons } = await audioApi.list();
      const sleepTrack = lessons.find((l) => l.category === 'evening_sleep' && !l.locked && l.audioUrl);
      if (sleepTrack) {
        await usePlayer.getState().playTrack(sleepTrack);
        router.push(`/player/${sleepTrack.id}`);
      } else {
        router.push('/(tabs)/studio');
      }
    } catch {
      router.push('/(tabs)/studio');
    }
  };

  const meta = WINDOW_META[windowKey];
  const actions = today?.actions ?? {};

  return (
    <Screen>
      <WindowSky windowKey={windowKey} height={190}>
        <View style={styles.skyContent}>
          <Text style={styles.greeting}>{greetingFor(new Date(), user?.name)}</Text>
          <Text style={styles.windowLabel}>{meta.label}</Text>
          <Text style={styles.windowHours}>
            {meta.hours} · {meta.essence}
          </Text>
        </View>
      </WindowSky>

      {pendingSync && (
        <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }} style={styles.offlineBar}>
          <Ionicons name="cloud-offline" size={14} color={COLORS.body} />
          <Text style={styles.offlineText}>Offline - your logs are queued and will sync automatically.</Text>
        </MotiView>
      )}

      {today?.isGentleMode && (
        <MotiView style={styles.gentleBar}>
          <Ionicons name="shield-checkmark" size={16} color={COLORS.forest} />
          <Text style={styles.gentleBarText}>Gentle Nourishment Mode - your rhythm is adapted for safety.</Text>
        </MotiView>
      )}

      {/* Daily quote (free tier) with one-tap share */}
      {today?.quote ? (
        <MotiView from={{ opacity: 0, translateY: 10 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring' }} style={styles.quoteCard}>
          <Text style={styles.quoteText}>"{today.quote.quote_text}"</Text>
          <View style={styles.quoteFooter}>
            <Text style={styles.quoteAuthor}>- {today.quote.author_or_theme}</Text>
            <Pressable
              onPress={() => shareQuote(today.quote!.quote_text, today.quote!.author_or_theme)}
              style={styles.shareBtn}
              accessibilityLabel="Share today's quote"
            >
              <Ionicons name="share-social" size={18} color={COLORS.forest} />
            </Pressable>
          </View>
        </MotiView>
      ) : (
        <SkeletonCard height={96} />
      )}

      {/* Window-specific active card */}
      {!today ? (
        <SkeletonCard height={200} />
      ) : (
        <MotiView key={windowKey} from={{ opacity: 0, translateY: 16 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring', stiffness: 190, damping: 20 }}>
          {windowKey === 'morning' && (
            <View style={styles.windowCard}>
              <Text style={styles.windowTitle}>Morning Alignment & Water Fast</Text>
              {today.isGentleMode ? (
                <Text style={styles.windowBody}>
                  Your gentle morning: a tall glass of water, a slow cup of {today.recommended.morningTeas[0]?.common_name ?? 'warm herbal tea'}, and a few quiet breaths before the day begins.
                </Text>
              ) : (
                <Text style={styles.windowBody}>
                  Water first, then a quiet cup of {today.recommended.morningTeas[0]?.common_name ?? 'herbal tea'}. No food yet - let the morning stay clear.
                </Text>
              )}
              <LogRippleButton label="Log Morning Tea" logged={Boolean(actions.morning_tea)} onPress={() => logAction('morning_tea')} />
              <WaterCounter cups={today.hydration.cups} goal={today.hydration.goal} onAdd={addWater} />
            </View>
          )}

          {windowKey === 'midday' && (
            <View style={styles.windowCard}>
              <Text style={styles.windowTitle}>Midday Fruit & Juice Window</Text>
              <Text style={styles.windowBody}>
                {actions.morning_tea ? 'You broke your morning with stillness - well done. ' : ''}
                Break the fast gently: one kind of ripe fruit, eaten slowly, until satisfied but light.
              </Text>
              <View style={styles.chipsWrap}>
                {today.fruitGuide.slice(0, 5).map((fruit) => (
                  <View key={fruit} style={styles.chip}>
                    <Text style={styles.chipText}>{fruit}</Text>
                  </View>
                ))}
              </View>
              <LogRippleButton label="Log My Fruit Meal" logged={Boolean(actions.midday_fruit)} onPress={() => logAction('midday_fruit')} icon="nutrition" />
            </View>
          )}

          {windowKey === 'evening' && (
            <View style={styles.windowCard}>
              <Text style={styles.windowTitle}>Evening Salad & Herb Window</Text>
              <Text style={styles.windowBody}>
                Build a starchless salad from {today.recommended.saladGreens.map((h: any) => h.common_name).join(', ') || 'leafy greens'} with a lemon-oil
                dressing, and finish your plate before 7:00 PM. An evening herb pairs well afterwards.
              </Text>
              <View style={styles.chipsWrap}>
                {today.recommended.eveningHerbs.map((h: any) => (
                  <Pressable key={h.id} style={styles.chip} onPress={() => routerNav.push(`/herb/${h.id}`)}>
                    <Ionicons name="leaf" size={13} color={COLORS.sage} />
                    <Text style={styles.chipText}>{h.common_name}</Text>
                  </Pressable>
                ))}
              </View>
              <LogRippleButton label="Log My Evening Salad" logged={Boolean(actions.evening_salad)} onPress={() => logAction('evening_salad')} icon="restaurant" />
              <Text style={styles.reminderNote}>A gentle reminder arrives at 6:30 PM to help you finish before 7.</Text>
            </View>
          )}

          {windowKey === 'overnight' && (
            <View style={styles.windowCard}>
              <Text style={styles.windowTitle}>Overnight Cellular Renewal</Text>
              <Text style={styles.windowBody}>
                Eating is done; the deep work begins. Let stillness settle, then let sleep do the cleansing.
              </Text>
              <Pressable onPress={playSleepMeditation} style={styles.sleepBtn}>
                <Ionicons name="moon" size={18} color={COLORS.sand} />
                <Text style={styles.sleepBtnText}>Play Evening Stillness & Sleep</Text>
              </Pressable>
              <LogRippleButton label="Log My Evening Stillness" logged={Boolean(actions.evening_stillness)} onPress={() => logAction('evening_stillness')} icon="moon" />
            </View>
          )}
        </MotiView>
      )}

      {/* 4-window rhythm overview (view-only for all tiers) */}
      {today && (
        <View style={styles.rhythmOverview}>
          <Text style={styles.overviewTitle}>Your four windows</Text>
          {WINDOW_ORDER.map((key) => {
            const w = WINDOW_META[key];
            const active = key === windowKey;
            return (
              <View key={key} style={[styles.overviewRow, active && styles.overviewRowActive]}>
                <Ionicons
                  name={key === 'morning' ? 'sunny' : key === 'midday' ? 'partly-sunny' : key === 'evening' ? 'flower' : 'moon'}
                  size={18}
                  color={active ? COLORS.forest : COLORS.muted}
                />
                <View style={styles.overviewText}>
                  <Text style={[styles.overviewLabel, active && { color: COLORS.forest }]}>{w.label}</Text>
                  <Text style={styles.overviewHours}>{w.hours}</Text>
                </View>
                {active && <View style={styles.nowDot} />}
              </View>
            );
          })}
        </View>
      )}

      {today?.advisories?.length ? (
        <View style={styles.advisoryBox}>
          {today.advisories.slice(0, 2).map((a) => (
            <Text key={a.flag} style={styles.advisoryText}>
              {a.message}
            </Text>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  skyContent: { padding: 20, paddingBottom: 22 },
  greeting: { fontFamily: FONTS.serif, fontSize: 24, color: COLORS.forestDeep },
  windowLabel: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.forest, marginTop: 6 },
  windowHours: { fontFamily: FONTS.body, fontSize: 12.5, color: COLORS.body, marginTop: 2 },
  offlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.goldSoft,
    borderRadius: RADIUS.md,
    padding: 10,
    marginTop: 14,
  },
  offlineText: { fontFamily: FONTS.body, fontSize: 12.5, color: COLORS.body, flex: 1 },
  gentleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.sageMist,
    borderRadius: RADIUS.md,
    padding: 10,
    marginTop: 14,
  },
  gentleBarText: { fontFamily: FONTS.medium, fontSize: 12.5, color: COLORS.forest, flex: 1 },
  quoteCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginTop: 16,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.gold,
  },
  quoteText: { fontFamily: FONTS.serif, fontSize: 18, lineHeight: 26, color: COLORS.forest },
  quoteFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  quoteAuthor: { fontFamily: FONTS.body, fontSize: 12.5, color: COLORS.muted },
  shareBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.sageMist, alignItems: 'center', justifyContent: 'center' },
  windowCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg + 2,
    padding: 18,
    marginTop: 16,
    gap: 14,
    shadowColor: COLORS.forestDeep,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  windowTitle: { ...TYPE.h2 },
  windowBody: { ...TYPE.body, marginTop: -6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.sageMist,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 34,
  },
  chipText: { fontFamily: FONTS.body, fontSize: 12, color: COLORS.forest, maxWidth: 260 },
  reminderNote: { ...TYPE.small },
  sleepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.nightSky,
    borderRadius: RADIUS.md,
    minHeight: 52,
  },
  sleepBtnText: { fontFamily: FONTS.semibold, fontSize: 14.5, color: COLORS.sand },
  rhythmOverview: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 16,
    gap: 10,
  },
  overviewTitle: { ...TYPE.h3 },
  overviewRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: RADIUS.sm },
  overviewRowActive: { backgroundColor: COLORS.sageMist },
  overviewText: { flex: 1 },
  overviewLabel: { fontFamily: FONTS.medium, fontSize: 13.5, color: COLORS.body },
  overviewHours: { fontFamily: FONTS.body, fontSize: 11.5, color: COLORS.muted },
  nowDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.gold },
  advisoryBox: { backgroundColor: COLORS.terracottaSoft, borderRadius: RADIUS.md, padding: 12, marginTop: 16, gap: 4 },
  advisoryText: { fontFamily: FONTS.body, fontSize: 12.5, color: COLORS.body },
});
