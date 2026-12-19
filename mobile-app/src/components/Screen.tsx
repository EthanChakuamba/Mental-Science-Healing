import React, { useEffect } from 'react';
import { View, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MotiView } from 'moti';
import { StatusBar } from 'expo-status-bar';
import { COLORS, LAYOUT } from '../theme';

type Props = {
  children: React.ReactNode;
  /** scrollable body (default true) */
  scroll?: boolean;
  /** sky-tinted background color */
  tone?: keyof typeof COLORS;
  padded?: boolean;
  /** center content vertically (welcome/welcome-like screens) */
  center?: boolean;
};

/** Base screen: safe area + gentle fade-in on mount (never an abrupt jump). */
export default function Screen({ children, scroll = true, tone = 'sand', padded = true, center = false }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ type: 'timing', duration: 380 }} style={[styles.root, { backgroundColor: COLORS[tone] }]}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          {scroll ? (
            <ScrollView
              contentContainerStyle={[
                { paddingBottom: 32 + insets.bottom, paddingHorizontal: padded ? LAYOUT.screenPadding : 0, paddingTop: padded ? 8 : 0 },
                center && styles.center,
              ]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.flex, { paddingHorizontal: padded ? LAYOUT.screenPadding : 0 }, center && styles.center]}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </MotiView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  flex: { flex: 1 },
  center: { justifyContent: 'center', flexGrow: 1 },
});
