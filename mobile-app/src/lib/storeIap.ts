import { Platform } from 'react-native';
import { subscriptionsApi } from './api';
import { useAuth } from '../stores/auth';

/**
 * Store purchase abstraction (Google Play Billing / Apple In-App Purchases).
 *
 * react-native-iap needs native modules, so it is loaded with a guarded
 * require: on web / Expo Go the functions report "unavailable" instead of
 * crashing. With a dev-client or store build, purchases run end-to-end and
 * the purchase token / receipt is verified server-side
 * (POST /api/subscriptions/store/verify).
 */

type IapModule = typeof import('react-native-iap');

let iapModule: IapModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
  iapModule = require('react-native-iap');
} catch {
  iapModule = null; // Expo Go or web
}

export function storeBillingAvailable(): boolean {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  if (!iapModule) return false;
  // initConnection throws in unsupported environments - try it lazily at purchase time.
  return true;
}

/** Run one store subscription purchase and verify it with the backend. */
export async function purchaseAndVerifySubscription(
  plan: 'monthly' | 'annual',
  productId: string
): Promise<{ tier: string; expiresAt: string } | { unavailable: string }> {
  if (!iapModule) {
    return { unavailable: 'In-store billing needs a store or dev-client build. Use card or mobile money here.' };
  }
  const iap = iapModule;
  try {
    await iap.initConnection();

    let token: string | null = null;
    if (Platform.OS === 'android') {
      // Android: requestSubscription returns the purchase token.
      const purchases: any = await iap.requestSubscription({ skus: [productId] } as any);
      const first = Array.isArray(purchases) ? purchases[0] : purchases;
      token = first?.purchaseToken ?? first?.dataAndroid ?? null;
      if (!token) throw new Error('Play Billing returned no purchase token.');
      const verified = await subscriptionsApi.storeVerify({ platform: 'android', purchaseToken: token, productId });
      await useAuth.getState().refreshUser();
      return { tier: verified.tier, expiresAt: verified.expiresAt };
    }

    // iOS: requestSubscription returns the transaction receipt.
    const purchases: any = await iap.requestSubscription({ skus: [productId] } as any);
    const first = Array.isArray(purchases) ? purchases[0] : purchases;
    token = first?.transactionReceipt ?? first?.transactionIdentifier ?? null;
    if (!token) throw new Error('App Store returned no receipt.');
    const verified = await subscriptionsApi.storeVerify({ platform: 'ios', receipt: token, productId });
    try {
      await iap.finishTransaction({ purchase: first, isConsumable: false });
    } catch {
      // finishTransaction failures must not lose a verified grant
    }
    await useAuth.getState().refreshUser();
    return { tier: verified.tier, expiresAt: verified.expiresAt };
  } finally {
    try {
      await iap.endConnection();
    } catch {
      // ignore
    }
  }
}
