import { create } from 'zustand';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { authApi, setTokens, type User, type HealthFlags } from '../lib/api';

const STORAGE_KEY = 'mucusless-auth-v1';

// SecureStore on web throws; AsyncStorage is fine there.
const storage = {
  getItem: async (key: string) => {
    if (Platform.OS === 'web') return AsyncStorage.getItem(key);
    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string) => {
    if (Platform.OS === 'web') return AsyncStorage.setItem(key, value);
    return SecureStore.setItemAsync(key, value);
  },
  removeItem: async (key: string) => {
    if (Platform.OS === 'web') return AsyncStorage.removeItem(key);
    return SecureStore.deleteItemAsync(key);
  },
};

type Persisted = { token: string | null; refreshToken: string | null; user: User | null; healthFlags: HealthFlags | null };

type AuthState = Persisted & {
  booted: boolean;
  busy: boolean;
  error: string | null;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<User>;
  applySession: (token: string, refreshToken: string, user: User, healthFlags?: HealthFlags | null) => Promise<void>;
  setHealthFlags: (flags: HealthFlags) => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (patch: Partial<User>) => void;
  signOut: () => Promise<void>;
  clearError: () => void;
};

async function persist(state: AuthState) {
  const snapshot: Persisted = {
    token: state.token,
    refreshToken: state.refreshToken,
    user: state.user,
    healthFlags: state.healthFlags,
  };
  await storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

function isTierActive(user: User | null): boolean {
  if (!user || user.accessTier === 'free') return false;
  if (!user.tierExpiryDate) return true;
  return new Date(user.tierExpiryDate).getTime() > Date.now();
}

export const useAuth = create<AuthState>((set, get) => ({
  booted: false,
  busy: false,
  error: null,
  token: null,
  refreshToken: null,
  user: null,
  healthFlags: null,

  bootstrap: async () => {
    try {
      const raw = await storage.getItem(STORAGE_KEY);
      if (raw) {
        const snap = JSON.parse(raw) as Persisted;
        setTokens(snap.token, snap.refreshToken);
        set({ token: snap.token, refreshToken: snap.refreshToken, user: snap.user, healthFlags: snap.healthFlags });
        // Lazily downgrade an expired tier on boot.
        if (snap.user && !isTierActive(snap.user) && snap.user.accessTier !== 'free') {
          const user = { ...snap.user, accessTier: 'free' as const, tierExpiryDate: null };
          set({ user });
          setTokens(snap.token, snap.refreshToken);
        }
        if (snap.token) {
          try {
            const me = await authApi.me();
            set({ user: me.user, healthFlags: me.healthFlags });
          } catch {
            // offline or token expired - keep cached user
          }
        }
      }
    } finally {
      set({ booted: true });
    }
  },

  login: async (email, password) => {
    set({ busy: true, error: null });
    try {
      const data = await authApi.login({ email: email.trim(), password });
      await get().applySession(data.token, data.refreshToken, data.user);
      return data.user;
    } catch (err: any) {
      set({ error: err.message });
      throw err;
    } finally {
      set({ busy: false });
    }
  },

  register: async (name, email, password, phone) => {
    set({ busy: true, error: null });
    try {
      const data = await authApi.register({ name: name.trim(), email: email.trim(), password, phone });
      await get().applySession(data.token, data.refreshToken, data.user);
      return data.user;
    } catch (err: any) {
      set({ error: err.message });
      throw err;
    } finally {
      set({ busy: false });
    }
  },

  applySession: async (token, refreshToken, user, healthFlags) => {
    setTokens(token, refreshToken);
    set({ token, refreshToken, user, healthFlags: healthFlags ?? get().healthFlags, error: null });
    await persist(get());
  },

  setHealthFlags: async (flags) => {
    set({ healthFlags: flags });
    await persist(get());
  },

  refreshUser: async () => {
    if (!get().token) return;
    try {
      const me = await authApi.me();
      set({ user: me.user, healthFlags: me.healthFlags });
      await persist(get());
    } catch {
      // keep cached profile when offline
    }
  },

  updateUser: (patch) => {
    const user = get().user;
    if (!user) return;
    set({ user: { ...user, ...patch } });
    persist(get());
  },

  signOut: async () => {
    setTokens(null, null);
    set({ token: null, refreshToken: null, user: null, healthFlags: null, error: null });
    await storage.removeItem(STORAGE_KEY);
  },

  clearError: () => set({ error: null }),
}));

/** Tier helper used across screens (free < herb_buyer < premium). */
export function tierAtLeast(user: User | null | undefined, minTier: 'free' | 'herb_buyer' | 'premium'): boolean {
  const rank = { free: 0, herb_buyer: 1, premium: 2 };
  if (!user) return minTier === 'free';
  if (!isTierActive(user)) return minTier === 'free';
  return rank[user.accessTier] >= rank[minTier];
}
