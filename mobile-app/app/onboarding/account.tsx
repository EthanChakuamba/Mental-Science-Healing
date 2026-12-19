import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { MotiView } from 'moti';
import Screen from '../../src/components/Screen';
import PrimaryButton from '../../src/components/PrimaryButton';
import { COLORS, FONTS, RADIUS, TYPE } from '../../src/theme';
import { useAuth } from '../../src/stores/auth';
import { onboardingApi } from '../../src/lib/api';

/** Create an account or sign in - first gate of the onboarding journey. */
export default function AccountScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'register' | 'signin'>(params.mode === 'signin' ? 'signin' : 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login, register, busy } = useAuth();

  const submit = async () => {
    setError('');
    try {
      if (mode === 'register') {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      const status = await onboardingApi.status();
      if (!status.hasTriage) router.replace('/onboarding/triage');
      else router.replace('/(tabs)/home');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <Screen>
      <MotiView from={{ opacity: 0, translateY: 10 }} animate={{ opacity: 1, translateY: 0 }} transition={{ type: 'spring' }}>
        <Text style={styles.title}>{mode === 'register' ? 'Create your space' : 'Welcome back'}</Text>
        <Text style={styles.sub}>
          {mode === 'register'
            ? 'Your rhythm, your data, your pace. One account keeps everything in step across devices.'
            : 'Step back onto the path where you left it.'}
        </Text>
      </MotiView>

        {error !== '' && <Text style={styles.error}>{error}</Text>}

        {mode === 'register' && (
          <View style={styles.field}>
            <Text style={styles.label}>Your name</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Nyasha" placeholderTextColor={COLORS.muted} autoCapitalize="words" />
          </View>
        )}
        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={COLORS.muted} keyboardType="email-address" autoCapitalize="none" />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Password (min 8 characters)</Text>
          <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="••••••••" placeholderTextColor={COLORS.muted} secureTextEntry />
        </View>

        <PrimaryButton label={mode === 'register' ? 'Create Account & Continue' : 'Sign In'} onPress={submit} loading={busy} />

        <Pressable onPress={() => { setMode(mode === 'register' ? 'signin' : 'register'); setError(''); }} style={styles.switchBtn}>
          <Text style={styles.switchText}>
            {mode === 'register' ? 'I already have an account' : 'New here? Begin my alignment'}
          </Text>
        </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...TYPE.h1 },
  sub: { ...TYPE.body, marginBottom: 8 },
  error: { fontFamily: FONTS.body, fontSize: 13, color: COLORS.terracotta },
  field: { gap: 6, marginBottom: 14 },
  label: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    borderWidth: 1.5,
    borderColor: COLORS.sageLight,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    minHeight: 48,
    paddingHorizontal: 14,
    fontFamily: FONTS.body,
    fontSize: 15,
    color: COLORS.ink,
  },
  switchBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  switchText: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.sage },
});
