import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ActivityIndicator, Platform, TextInput } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, TYPE } from '../theme';
import { subscriptionsApi, scanApi } from '../lib/api';
import { storeBillingAvailable, purchaseAndVerifySubscription } from '../lib/storeIap';
import PrimaryButton from './PrimaryButton';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** called after a successful unlock (tier refreshed upstream) */
  onUnlocked?: () => void;
};

/**
 * Clean, non-intrusive upgrade modal covering the unlock paths:
 *  - voucher redemption (Herb Buyer, from the physical package)
 *  - Paynow / EcoCash + Stripe Checkout (Inner Circle subscription)
 */
export default function PaywallModal({ visible, onClose, onUnlocked }: Props) {
  const [plans, setPlans] = useState<{
    monthly: number; annual: number; currency: string; monthlyProductId: string; annualProductId: string;
  } | null>(null);
  const [providers, setProviders] = useState({ stripe: true, paynow: true, googlePlay: false, apple: false });
  const [storeReady, setStoreReady] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [voucher, setVoucher] = useState('');
  const [pollRef, setPollRef] = useState<string | null>(null);
  const [payStatus, setPayStatus] = useState('');
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError('');
    setSuccess(null);
    setStoreReady(storeBillingAvailable());
    subscriptionsApi
      .plans()
      .then((d) => {
        setPlans(d.pricing);
        setProviders(d.providers);
      })
      .catch((e) => setError(e.message));
  }, [visible]);

  // Poll Paynow after initiating a mobile-money payment.
  useEffect(() => {
    if (!pollRef) return;
    let alive = true;
    const timer = setInterval(async () => {
      try {
        const res = await subscriptionsApi.paynowStatus(pollRef);
        if (!alive) return;
        setPayStatus(res.status);
        if (res.status === 'paid') {
          clearInterval(timer);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          setSuccess('Welcome to the Inner Circle. Payment received.');
          onUnlocked?.();
        } else if (res.status === 'failed' || res.status === 'cancelled') {
          clearInterval(timer);
        }
      } catch {
        // transient network error - keep polling
      }
    }, 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [pollRef, onUnlocked]);

  const startPaynow = async (plan: 'monthly' | 'annual') => {
    setBusy(plan);
    setError('');
    try {
      const res = await subscriptionsApi.paynowInitiate(plan);
      setPollRef(res.reference);
      setPayStatus('pending');
      if (Platform.OS === 'web') {
        window.open(res.redirectUrl, '_blank');
      } else {
        await WebBrowser.openBrowserAsync(res.redirectUrl);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const startStripe = async (plan: 'monthly' | 'annual') => {
    setBusy(plan);
    setError('');
    try {
      const res = await subscriptionsApi.stripeCheckout(plan);
      if (Platform.OS === 'web') {
        window.location.assign(res.url);
      } else {
        await WebBrowser.openBrowserAsync(res.url);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const startStore = async (plan: 'monthly' | 'annual') => {
    if (!plans) return;
    const productId = plan === 'annual' ? plans.annualProductId : plans.monthlyProductId;
    setBusy(plan);
    setError('');
    try {
      const res = await purchaseAndVerifySubscription(plan, productId);
      if ('unavailable' in res) {
        setError(res.unavailable);
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSuccess('Welcome to the Inner Circle. Store subscription verified.');
      onUnlocked?.();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const redeem = async () => {
    setBusy('voucher');
    setError('');
    try {
      const redeemed = await scanApi.redeem(voucher.trim().toUpperCase());
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSuccess(`Unlocked! Herb Buyer access for ${redeemed.voucher.unlockDays} days.`);
      onUnlocked?.();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <MotiView from={{ translateY: 60, opacity: 0 }} animate={{ translateY: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 22 }} style={styles.sheet}>
          <View style={styles.handle} />
          <Pressable onPress={onClose} style={styles.close} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={COLORS.muted} />
          </Pressable>

          {success ? (
            <View style={styles.successWrap}>
              <MotiView from={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
                <Ionicons name="checkmark-circle" size={64} color={COLORS.success} />
              </MotiView>
              <Text style={styles.successText}>{success}</Text>
              <PrimaryButton label="Continue" onPress={onClose} />
            </View>
          ) : (
            <>
              <Text style={styles.title}>Unlock your full path</Text>
              <Text style={styles.subtitle}>
                {plans
                  ? `Inner Circle Mastery - ${plans.currency} ${plans.monthly}/month or ${plans.currency} ${plans.annual}/year`
                  : 'Loading plans...'}
              </Text>

              {payStatus !== '' && !success && (
                <View style={styles.pendingBox}>
                  <ActivityIndicator color={COLORS.sage} />
                  <Text style={styles.pendingText}>Waiting for your mobile money payment ({payStatus})...</Text>
                </View>
              )}
              {error !== '' && <Text style={styles.error}>{error}</Text>}

              <View style={styles.perks}>
                {[
                  'Full Mental Science & Meditative Audio Studio',
                  'Offline audio downloads - zero-data playback',
                  'Advanced V = P - O analytics and milestone badges',
                  'Direct Healer Q&A box',
                ].map((perk) => (
                  <View key={perk} style={styles.perkRow}>
                    <Ionicons name="leaf" size={14} color={COLORS.sage} />
                    <Text style={styles.perkText}>{perk}</Text>
                  </View>
                ))}
              </View>

              <PrimaryButton
                label={busy === 'monthly' ? 'Opening Paynow...' : 'Subscribe with EcoCash / Paynow - monthly'}
                onPress={() => startPaynow('monthly')}
                disabled={!providers.paynow || busy !== null || pollRef !== null}
              />
              {(providers.googlePlay || providers.apple) && storeReady && (
                <PrimaryButton
                  label={busy === 'monthly' ? 'Contacting store...' : Platform.OS === 'ios' ? 'Subscribe via App Store - monthly' : 'Subscribe via Google Play - monthly'}
                  onPress={() => startStore('monthly')}
                  variant="ghost"
                  disabled={busy !== null || pollRef !== null}
                />
              )}
              {providers.stripe && (
                <PrimaryButton
                  label={busy === 'annual' ? 'Opening Stripe...' : 'Pay with card (Stripe) - annual, best value'}
                  onPress={() => startStripe('annual')}
                  variant="ghost"
                  disabled={busy !== null || pollRef !== null}
                />
              )}

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or unlock Herb Buyer with your package code</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.voucherRow}>
                <TextInput
                  style={styles.voucherInput}
                  value={voucher}
                  onChangeText={(t) => setVoucher(t.toUpperCase())}
                  placeholder="HERB-2026-XXXXXX"
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                <PrimaryButton label={busy === 'voucher' ? '...' : 'Redeem'} onPress={redeem} small disabled={busy !== null || voucher.trim().length < 6} />
              </View>
            </>
          )}
        </MotiView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(18,41,30,0.55)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.sand,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 34,
    gap: 10,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: COLORS.sageLight, marginBottom: 8 },
  close: { position: 'absolute', right: 14, top: 14, padding: 10, zIndex: 2 },
  title: { ...TYPE.h1 },
  subtitle: { ...TYPE.body, color: COLORS.muted },
  perks: { backgroundColor: COLORS.white, borderRadius: RADIUS.md, padding: 14, gap: 8, marginVertical: 6 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkText: { ...TYPE.body, fontSize: 13.5 },
  pendingBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.goldSoft, padding: 12, borderRadius: RADIUS.md },
  pendingText: { ...TYPE.small, color: COLORS.body, flex: 1 },
  error: { ...TYPE.small, color: COLORS.terracotta },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 8 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.sageLight },
  dividerText: { fontFamily: FONTS.body, fontSize: 11, color: COLORS.muted, maxWidth: 150, textAlign: 'center' },
  voucherRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  voucherInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    minHeight: 48,
    paddingHorizontal: 12,
    fontFamily: FONTS.semibold,
    fontSize: 15,
    color: COLORS.forest,
    letterSpacing: 1,
  },
  successWrap: { alignItems: 'center', gap: 14, paddingVertical: 24 },
  successText: { ...TYPE.h3, textAlign: 'center', color: COLORS.forest },
});
