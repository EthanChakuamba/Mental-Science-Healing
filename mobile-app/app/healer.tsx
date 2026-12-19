import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Screen from '../src/components/Screen';
import PrimaryButton from '../src/components/PrimaryButton';
import TierGate from '../src/components/TierGate';
import EmptyState from '../src/components/EmptyState';
import { SkeletonList } from '../src/components/Skeleton';
import { COLORS, FONTS, RADIUS, TYPE } from '../src/theme';
import { healerApi } from '../src/lib/api';
import { useAuth, tierAtLeast } from '../src/stores/auth';

type Message = { id: string; question: string; reply: string | null; status: 'pending' | 'answered'; created_at: string; replied_at: string | null };

/** Direct Healer Q&A box (Inner Circle). Questions land in the admin inbox. */
export default function HealerScreen() {
  const user = useAuth((s) => s.user);
  const isPremium = tierAtLeast(user, 'premium');
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    if (!isPremium) return;
    try {
      const data = await healerApi.messages();
      setMessages(data.messages);
    } catch (err: any) {
      setError(err.message);
      setMessages([]);
    }
  }, [isPremium]);

  useEffect(() => {
    load();
  }, [load]);

  const send = async () => {
    setBusy(true);
    setError('');
    try {
      await healerApi.send(draft.trim());
      setDraft('');
      setSent(true);
      setTimeout(() => setSent(false), 4000);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!isPremium) {
    return (
      <Screen>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <Ionicons name="chevron-back" size={22} color={COLORS.forest} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <TierGate
          title="Direct Healer Q&A"
          message="Inner Circle members can send private questions straight to the healer's inbox and receive personal replies, usually within 48 hours."
          ctaLabel="See the Inner Circle"
          onCta={() => router.push('/paywall')}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <SafeAreaView edges={['top']} style={styles.flex}>
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={22} color={COLORS.sand} />
            </Pressable>
            <Text style={styles.headerTitle}>Healer Q&A</Text>
            <View style={{ width: 48 }} />
          </View>

          <View style={styles.listWrap}>
            {!messages ? (
              <SkeletonList count={2} height={120} />
            ) : messages.length === 0 ? (
              <EmptyState
                icon="chatbubble-ellipses"
                title="Ask anything"
                message="Your first question goes straight to the healer's private inbox. Ask about herbs, the rhythm, or the mental side of cleansing."
              />
            ) : (
              <FlatList
                data={messages}
                keyExtractor={(m) => m.id}
                contentContainerStyle={styles.list}
                renderItem={({ item }) => (
                  <MotiView from={{ opacity: 0, translateY: 10 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring' }} style={styles.threadCard}>
                    <Text style={styles.question}>{item.question}</Text>
                    <Text style={styles.meta}>
                      {new Date(item.created_at).toLocaleString()} · {item.status === 'pending' ? 'awaiting the healer' : 'answered'}
                    </Text>
                    {item.reply && (
                      <View style={styles.replyBox}>
                        <View style={styles.replyHeader}>
                          <Ionicons name="leaf" size={13} color={COLORS.sage} />
                          <Text style={styles.replyLabel}>The healer replies</Text>
                        </View>
                        <Text style={styles.replyText}>{item.reply}</Text>
                      </View>
                    )}
                  </MotiView>
                )}
              />
            )}
          </View>

          {sent && (
            <MotiView from={{ opacity: 0, translateY: 6 }} animate={{ opacity: 1, translateY: 0 }} style={styles.sentNote}>
              <Ionicons name="checkmark-circle" size={15} color={COLORS.success} />
              <Text style={styles.sentText}>Sent - the healer usually replies within 48 hours.</Text>
            </MotiView>
          )}
          {error !== '' && <Text style={styles.error}>{error}</Text>}

          <View style={styles.compose}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask the healer something private..."
              placeholderTextColor={COLORS.muted}
              multiline
              textAlignVertical="top"
            />
            <PrimaryButton label={busy ? '...' : 'Send'} onPress={send} small disabled={busy || draft.trim().length < 10} />
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  backBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...TYPE.h3 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  backText: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.sage },
  listWrap: { flex: 1 },
  list: { padding: 16, gap: 12 },
  threadCard: { backgroundColor: COLORS.white, borderRadius: RADIUS.lg, padding: 14 },
  question: { ...TYPE.body, fontFamily: FONTS.semibold, color: COLORS.forest },
  meta: { ...TYPE.small, marginTop: 4 },
  replyBox: { backgroundColor: COLORS.sageMist, borderRadius: RADIUS.md, padding: 12, marginTop: 10 },
  replyHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  replyLabel: { ...TYPE.label },
  replyText: { ...TYPE.body, fontSize: 13.5 },
  sentNote: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 6 },
  sentText: { ...TYPE.small, color: COLORS.success },
  error: { ...TYPE.small, color: COLORS.terracotta, paddingHorizontal: 16 },
  compose: { flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 24, alignItems: 'flex-end', backgroundColor: COLORS.sand },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    minHeight: 52,
    maxHeight: 120,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: FONTS.body,
    fontSize: 14.5,
    color: COLORS.ink,
  },
});
