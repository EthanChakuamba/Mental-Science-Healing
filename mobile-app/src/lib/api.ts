import axios, { AxiosError } from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Resolve the API base URL.
 * - Web PWA: same origin (nginx/Vercel rewrites proxy /api), or EXPO_PUBLIC_API_URL.
 * - Devices/simulators: EXPO_PUBLIC_API_URL from eas.json profile, or the Expo
 *   host machine's LAN IP (works with `npx expo start` on a phone), else localhost.
 */
function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return String(fromEnv).replace(/\/$/, '');
  if (Platform.OS === 'web') return '/api';
  const manifest: any = Constants.expoConfig?.extra as any;
  if (manifest?.apiUrl) return String(manifest.apiUrl).replace(/\/$/, '');
  const hostUri =
    (Constants as any)?.expoGoConfig?.developer?.host ||
    (Constants as any)?.linking?.uri;
  if (typeof hostUri === 'string' && hostUri.includes(':')) {
    const host = hostUri.split(':')[0];
    if (host && !host.startsWith('u')) return `http://${host}:4000/api`;
  }
  return 'http://localhost:4000/api';
}

export const API_BASE_URL = resolveBaseUrl();

export type User = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  age?: number | null;
  heightCm?: number | null;
  startingWeightKg?: number | null;
  currentWeightKg?: number | null;
  accessTier: 'free' | 'herb_buyer' | 'premium';
  tierExpiryDate?: string | null;
  protocolLevel?: number | null;
  isGentleMode: boolean;
  role: 'user' | 'healer' | 'admin';
};

export type HealthFlags = {
  is_pregnant: boolean;
  is_breastfeeding: boolean;
  has_bp_issue: boolean;
  has_diabetes: boolean;
  has_kidney_liver_issue: boolean;
  on_medication: boolean;
  eating_disorder_history: boolean;
  medical_notice_ack?: boolean;
};

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details?: any;
  constructor(status: number, code: string, message: string, details?: any) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const raw = axios.create({ baseURL: API_BASE_URL, timeout: 20000 });

// --- token plumbing (set from the auth store) ---
let accessToken: string | null = null;
let refreshToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export function setTokens(token: string | null, refresh: string | null) {
  accessToken = token;
  refreshToken = refresh;
}

export function setSessionExpiredHandler(fn: () => void) {
  onSessionExpired = fn;
}

raw.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (!refreshToken || refreshing) return refreshing ?? false;
  refreshing = (async () => {
    try {
      const res = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
      accessToken = res.data.token;
      refreshToken = res.data.refreshToken;
      return true;
    } catch {
      accessToken = null;
      refreshToken = null;
      onSessionExpired?.();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

raw.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<any>) => {
    const original = error.config as any;
    if (error.response?.status === 401 && original && !original.__retried && refreshToken) {
      original.__retried = true;
      if (await tryRefresh()) return raw(original);
    }
    const data = error.response?.data?.error;
    throw new ApiRequestError(
      error.response?.status ?? 0,
      data?.code ?? 'NETWORK',
      data?.message ?? (error.response ? `Request failed (${error.response.status})` : 'Cannot reach the healing server. Check your connection.'),
      data?.details
    );
  }
);

export const api = raw;

// ---------------------------------------------------------------------------
// Typed endpoint helpers (single source of truth for the client contract)
// ---------------------------------------------------------------------------

type Tokens = { token: string; refreshToken: string; user: User };

export const authApi = {
  register: (body: { name: string; email: string; password: string; phone?: string }) =>
    api.post<Tokens>('/auth/register', body).then((r) => r.data),
  login: (body: { email: string; password: string }) =>
    api.post<Tokens>('/auth/login', body).then((r) => r.data),
  me: () => api.get<{ user: User; healthFlags: HealthFlags | null; onboardingComplete: boolean }>('/auth/me').then((r) => r.data),
  logout: (everywhere = false) => api.post('/auth/logout', { everywhere }).then((r) => r.data),
};

export const onboardingApi = {
  status: () =>
    api
      .get<{ hasTriage: boolean; isGentleMode: boolean; canChooseTier: boolean; protocolLevel: number | null; advisories: { flag: string; message: string }[] }>(
        '/onboarding/status'
      )
      .then((r) => r.data),
  triage: (body: {
    name?: string;
    age: number;
    heightCm?: number;
    heightFt?: number;
    heightIn?: number;
    weightKg?: number;
    weightLbs?: number;
    flags: HealthFlags;
    acknowledgedMedicalNotice: boolean;
  }) =>
    api
      .post<{
        isGentleMode: boolean;
        canChooseTier: boolean;
        bmi: number | null;
        advisories: { flag: string; message: string }[];
        notice: string;
        nextStep: 'protocol' | 'gentle-mode';
      }>('/onboarding/triage', body)
      .then((r) => r.data),
  protocol: (protocolLevel: 1 | 2 | 3) =>
    api.post<{ protocolLevel: number; description: string }>('/onboarding/protocol', { protocolLevel }).then((r) => r.data),
};

export type HerbSummary = {
  id: string;
  lookup_code: string;
  common_name: string;
  botanical_name: string;
  category: string;
  contraindication_tags: string[];
  is_purgative?: boolean;
  isPurgative?: boolean;
  required_tier: 'free' | 'herb_buyer' | 'premium';
  locked?: boolean;
};

export type HerbDetail = HerbSummary & {
  description: string;
  benefits: string;
  prep_instructions: string;
  dosage: string;
  conflicts: { tag: string; flag: string; message: string }[];
  hasConflictWarning: boolean;
  disclaimer: string;
};

export type AudioLesson = {
  id: string;
  title: string;
  category: 'morning_alignment' | 'emotional_clearing' | 'evening_sleep' | 'mental_science';
  durationSec: number;
  coverUrl?: string | null;
  requiredTier: 'free' | 'herb_buyer' | 'premium';
  sortOrder?: number;
  locked: boolean;
  audioUrl: string | null;
  transcript: string | null;
  canDownloadOffline?: boolean;
};

export const rhythmApi = {
  today: () => api.get<any>('/rhythm/today').then((r) => r.data),
  log: (action: 'morning_tea' | 'midday_fruit' | 'evening_salad' | 'evening_stillness') =>
    api.post<{ ok: boolean; alreadyLogged?: boolean }>('/rhythm/log', { action }).then((r) => r.data),
  water: () => api.post<{ ok: boolean; cups: number }>('/rhythm/water').then((r) => r.data),
};

export const vitalityApi = {
  summary: () => api.get<any>('/vitality/summary').then((r) => r.data),
  log: (body: { weightKg?: number | null; bloating?: number | null; fog?: number | null; mucus?: number | null; date?: string }) =>
    api.post<any>('/vitality/log', body).then((r) => r.data),
  logs: (days: number) => api.get<{ days: number; logs: any[] }>(`/vitality/logs?days=${days}`).then((r) => r.data),
  milestones: () => api.get<{ milestones: any[] }>('/vitality/milestones').then((r) => r.data),
  insights: () => api.get<any>('/vitality/insights').then((r) => r.data),
};

export const herbsApi = {
  list: () => api.get<{ lockedForUser: boolean; herbs: HerbSummary[] }>('/herbs').then((r) => r.data),
  detail: (id: string) => api.get<HerbDetail>(`/herbs/${id}`).then((r) => r.data),
  safetyCheck: () =>
    api
      .get<{ isGentleMode: boolean; advisories: { flag: string; message: string }[]; medicalNotice: string; gentleNotice: string }>(
        '/herbs/safety/check'
      )
      .then((r) => r.data),
};

export const scanApi = {
  scan: (code: string) =>
    api
      .post<
        | { type: 'voucher'; code: string; unlockDays: number; herb: { id: string; common_name: string } | null; canRedeem: boolean; alreadyRedeemedByMe: boolean; alreadyRedeemedByOther: boolean }
        | { type: 'herb'; herb: { id: string; lookupCode: string; commonName: string; botanicalName: string; category: string }; locked: boolean }
      >('/scan', { code })
      .then((r) => r.data),
  redeem: (code: string) =>
    api
      .post<{ unlocked: boolean; voucher: { code: string; unlockDays: number; batchLabel: string }; herb: { id: string; common_name: string } | null; tier: 'herb_buyer'; expiresAt: string }>(
        '/vouchers/redeem',
        { code }
      )
      .then((r) => r.data),
};

export const audioApi = {
  list: () => api.get<{ unlocked: boolean; lessons: AudioLesson[] }>('/audio').then((r) => r.data),
  detail: (id: string) => api.get<AudioLesson>(`/audio/${id}`).then((r) => r.data),
  streamUrl: (id: string) => api.get<{ url: string; expiresIn: number }>(`/audio/${id}/stream-url`).then((r) => r.data),
  downloadUrl: (id: string) => api.get<{ url: string; expiresIn: number }>(`/audio/${id}/download-url`).then((r) => r.data),
};

export const contentApi = {
  quote: () => api.get<{ quote: { quote_text: string; author_or_theme: string } | null }>('/quotes/daily').then((r) => r.data),
  lessons: () =>
    api
      .get<{ lessons: { id: string; title: string; slug: string; summary: string; requiredTier: string; locked: boolean; body: string | null }[] }>(
        '/lessons'
      )
      .then((r) => r.data),
};

export const healerApi = {
  send: (question: string) => api.post('/healer/messages', { question }).then((r) => r.data),
  messages: () => api.get<{ messages: any[] }>('/healer/messages').then((r) => r.data),
};

export const subscriptionsApi = {
  plans: () =>
    api
      .get<{
        pricing: { monthly: number; annual: number; currency: string; monthlyProductId: string; annualProductId: string };
        providers: { stripe: boolean; paynow: boolean; googlePlay: boolean; apple: boolean };
      }>('/subscriptions/plans')
      .then((r) => r.data),
  mine: () => api.get<{ accessTier: string; tierExpiryDate: string | null; history: any[] }>('/subscriptions/me').then((r) => r.data),
  paynowInitiate: (plan: 'monthly' | 'annual', phone?: string) =>
    api.post<{ reference: string; redirectUrl: string; instructions: string }>('/subscriptions/paynow/initiate', { plan, phone }).then((r) => r.data),
  paynowStatus: (reference: string) =>
    api.get<{ status: string; expiresAt?: string }>(`/subscriptions/paynow/status/${encodeURIComponent(reference)}`).then((r) => r.data),
  stripeCheckout: (plan: 'monthly' | 'annual') =>
    api.post<{ sessionId: string; url: string }>('/subscriptions/stripe/checkout', { plan }).then((r) => r.data),
  stripeSession: (sessionId: string) =>
    api.get<{ status: string; expiresAt?: string }>(`/subscriptions/stripe/session/${encodeURIComponent(sessionId)}`).then((r) => r.data),
  storeVerify: (body: { platform: 'ios' | 'android'; purchaseToken?: string; receipt?: string; productId?: string }) =>
    api.post<{ verified: boolean; tier: string; expiresAt: string }>('/subscriptions/store/verify', body).then((r) => r.data),
};
