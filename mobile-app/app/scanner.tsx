import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator, Platform } from 'react-native';
import { router } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { MotiView } from 'moti';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Easing } from 'react-native-reanimated';
import { COLORS, FONTS, RADIUS, TYPE } from '../src/theme';
import { scanApi } from '../src/lib/api';
import { useAuth } from '../src/stores/auth';
import PrimaryButton from '../src/components/PrimaryButton';

type ScanResult =
  | { type: 'voucher'; code: string; unlockDays: number; herb: { id: string; common_name: string } | null; canRedeem: boolean; alreadyRedeemedByMe: boolean; alreadyRedeemedByOther: boolean }
  | { type: 'herb'; herb: { id: string; lookupCode: string; commonName: string; botanicalName: string; category: string }; locked: boolean };

/**
 * Module C: animated glowing corner-reticle scanner with manual code fallback
 * and a gentle bottom-sheet herb/voucher reveal.
 */
export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const lockRef = useRef(false);
  const user = useAuth((s) => s.user);

  useEffect(() => {
    if (Platform.OS === 'web') requestPermission();
  }, [requestPermission]);

  const resolve = async (code: string) => {
    setBusy(true);
    setError('');
    try {
      const res = await scanApi.scan(code.trim().toUpperCase());
      setResult(res);
      setScanned(true);
    } catch (err: any) {
      setError(err.message);
      // allow re-scan on miss
      setTimeout(() => {
        lockRef.current = false;
        setScanned(false);
      }, 1200);
    } finally {
      setBusy(false);
    }
  };

  const onBarcode = ({ data }: { data: string }) => {
    if (lockRef.current || busy) return;
    lockRef.current = true;
    resolve(data);
  };

  const redeemVoucher = async (code: string) => {
    setBusy(true);
    setError('');
    try {
      await scanApi.redeem(code);
      await useAuth.getState().refreshUser();
      setError('');
      setResult(null);
      router.replace('/(tabs)/herbs');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openHerb = (id: string, locked: boolean) => {
    if (locked) {
      router.replace('/paywall');
    } else {
      router.replace(`/herb/${id}`);
    }
  };

  const closeSheet = () => {
    setResult(null);
    setScanned(false);
    lockRef.current = false;
  };

  const showCamera = Platform.OS !== 'web' && permission?.granted;

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.closeBtn} accessibilityLabel="Close scanner">
            <Ionicons name="close" size={24} color={COLORS.sand} />
          </Pressable>
          <Text style={styles.title}>Scan Dispensary Code</Text>
        </View>

        <View style={styles.cameraArea}>
          {showCamera ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scanned ? undefined : onBarcode}
            />
          ) : (
            <View style={styles.cameraFallback}>
              <Ionicons name="camera" size={40} color={COLORS.sage} />
              <Text style={styles.fallbackText}>
                {Platform.OS === 'web'
                  ? 'The camera is unavailable in this browser - type the code below.'
                  : permission && !permission.granted
                    ? 'Camera access lets you scan package QR codes. Grant permission below, or type the code.'
                    : 'Requesting camera...'}
              </Text>
              {Platform.OS !== 'web' && permission && !permission.granted && (
                <PrimaryButton label="Grant camera access" onPress={() => requestPermission()} />
              )}
            </View>
          )}

          {/* glowing corner reticle overlay */}
          <View style={styles.reticleWrap} pointerEvents="none">
            <MotiView from={{ opacity: 0.5 }} animate={{ opacity: 1 }} transition={{ type: 'timing', duration: 1200, loop: true, repeatReverse: true }} style={styles.reticle}>
              {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
                <View key={corner} style={[styles.corner, styles[`corner_${corner}`]]} />
              ))}
              <MotiView
                from={{ translateY: -90 }}
                animate={{ translateY: 90 }}
                transition={{ type: 'timing', duration: 2200, loop: true, repeatReverse: true, easing: Easing.linear }}
                style={styles.scanLine}
              />
            </MotiView>
          </View>
        </View>

        <View style={styles.manualWrap}>
          <Text style={styles.manualLabel}>No QR? Type the code printed on the package:</Text>
          <View style={styles.manualRow}>
            <TextInput
              style={styles.manualInput}
              value={manual}
              onChangeText={(t) => setManual(t.toUpperCase())}
              placeholder="HERB-2026-FREE"
              placeholderTextColor={COLORS.muted}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <PrimaryButton label="Go" onPress={() => resolve(manual)} small disabled={manual.trim().length < 6 || busy} />
          </View>
          {busy && <ActivityIndicator color={COLORS.sage} style={{ marginTop: 8 }} />}
          {error !== '' && result === null && <Text style={styles.error}>{error}</Text>}
        </View>

        {/* bottom-sheet reveal */}
        {result && (
          <MotiView from={{ translateY: 300 }} animate={{ translateY: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }} style={styles.sheet}>
            <View style={styles.sheetHandle} />
            {result.type === 'voucher' ? (
              <>
                <View style={styles.sheetIcon}>
                  <Ionicons name="qr-code" size={26} color={COLORS.gold} />
                </View>
                <Text style={styles.sheetTitle}>Package voucher found</Text>
                <Text style={styles.sheetBody}>
                  {result.herb ? `Mapped to ${result.herb.common_name}. ` : ''}
                  Unlocks Herb Buyer Access for {result.unlockDays} days.
                </Text>
                {result.canRedeem ? (
                  <PrimaryButton label={busy ? 'Redeeming...' : `Redeem ${result.code}`} onPress={() => redeemVoucher(result.code)} disabled={busy} />
                ) : result.alreadyRedeemedByMe ? (
                  <Text style={styles.sheetNote}>Already yours - your access is active.</Text>
                ) : (
                  <Text style={styles.sheetNote}>This code was already used by another account.</Text>
                )}
                <PrimaryButton label="Close" onPress={closeSheet} variant="ghost" small />
              </>
            ) : (
              <>
                <View style={styles.sheetIcon}>
                  <Ionicons name="leaf" size={26} color={COLORS.sage} />
                </View>
                <Text style={styles.sheetTitle}>{result.herb.commonName}</Text>
                <Text style={styles.sheetBody}>{result.herb.botanicalName}</Text>
                {result.locked ? (
                  <>
                    <Text style={styles.sheetNote}>Herb profiles unlock with Herb Buyer Access.</Text>
                    <PrimaryButton label="See unlock options" onPress={() => openHerb(result.herb.id, true)} />
                  </>
                ) : (
                  <PrimaryButton label="Open herb profile" onPress={() => openHerb(result.herb.id, false)} />
                )}
                <PrimaryButton label="Close" onPress={closeSheet} variant="ghost" small />
              </>
            )}
            {error !== '' && <Text style={styles.error}>{error}</Text>}
          </MotiView>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.forestDeep },
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  closeBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.sand },
  cameraArea: { flex: 1, margin: 16, borderRadius: RADIUS.lg, overflow: 'hidden', backgroundColor: COLORS.forest },
  cameraFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30 },
  fallbackText: { ...TYPE.small, color: COLORS.sageLight, textAlign: 'center' },
  reticleWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  reticle: {
    width: 220,
    height: 220,
    position: 'relative',
    backgroundColor: 'transparent',
  },
  corner: { position: 'absolute', width: 42, height: 42, borderColor: COLORS.gold, borderStyle: 'solid' },
  corner_tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 16, shadowColor: COLORS.gold, shadowOpacity: 0.8, shadowRadius: 8 },
  corner_tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 16, shadowColor: COLORS.gold, shadowOpacity: 0.8, shadowRadius: 8 },
  corner_bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 16, shadowColor: COLORS.gold, shadowOpacity: 0.8, shadowRadius: 8 },
  corner_br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 16, shadowColor: COLORS.gold, shadowOpacity: 0.8, shadowRadius: 8 },
  scanLine: { position: 'absolute', left: 10, right: 10, top: 0, height: 2, backgroundColor: COLORS.gold, opacity: 0.9, borderRadius: 2 },
  manualWrap: { padding: 20, paddingBottom: 30, backgroundColor: COLORS.sand, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  manualLabel: { ...TYPE.small, marginBottom: 10 },
  manualRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  manualInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    minHeight: 48,
    paddingHorizontal: 14,
    fontFamily: FONTS.semibold,
    fontSize: 14,
    color: COLORS.forest,
  },
  error: { ...TYPE.small, color: COLORS.terracotta, marginTop: 8 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.sand,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 34,
    alignItems: 'center',
    gap: 10,
  },
  sheetHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: COLORS.sageLight, marginBottom: 4 },
  sheetIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.goldSoft, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { ...TYPE.h2, textAlign: 'center' },
  sheetBody: { ...TYPE.body, textAlign: 'center' },
  sheetNote: { ...TYPE.small, textAlign: 'center' },
});
