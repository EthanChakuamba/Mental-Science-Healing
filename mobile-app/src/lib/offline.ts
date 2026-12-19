import NetInfo from '@react-native-community/netinfo';
import { enqueueAction, takePendingActions, pendingActionCount } from './db';
import { api } from './api';

let flushing = false;
let listeners: ((online: boolean, pending: number) => void)[] = [];
let online = true;

export function onConnectivityChange(fn: (online: boolean, pending: number) => void): () => void {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}

function notify() {
  for (const fn of listeners) fn(online, -1);
}

export async function startOfflineSync(): Promise<void> {
  NetInfo.addEventListener((state) => {
    const wasOnline = online;
    online = Boolean(state.isConnected);
    if (!wasOnline && online) {
      flushQueue();
    }
    notify();
  });
  const state = await NetInfo.fetch();
  online = Boolean(state.isConnected);
  flushQueue();
}

export function isOnline(): boolean {
  return online;
}

/** Queue any write action while offline; fire-and-forget when online. */
export async function submitAction(kind: 'rhythm_log' | 'water_cup' | 'vitality_log', payload: any, send: () => Promise<any>): Promise<any> {
  if (online) {
    try {
      return await send();
    } catch (err: any) {
      const offlineShaped = !err?.status || err.status === 0 || err.code === 'NETWORK';
      if (!offlineShaped) throw err;
      await enqueueAction(kind, payload);
      return { queuedOffline: true };
    }
  }
  await enqueueAction(kind, payload);
  return { queuedOffline: true };
}

/** Push everything queued while offline to the server. */
export async function flushQueue(): Promise<number> {
  if (flushing || !online) return 0;
  flushing = true;
  let pushed = 0;
  try {
    let actions = await takePendingActions();
    while (actions.length) {
      for (const action of actions) {
        try {
          if (action.kind === 'rhythm_log') {
            await api.post('/rhythm/log', action.payload);
          } else if (action.kind === 'water_cup') {
            await api.post('/rhythm/water', {});
          } else if (action.kind === 'vitality_log') {
            await api.post('/vitality/log', action.payload);
          }
          pushed += 1;
        } catch (err: any) {
          // Tier errors and validation errors should not retry forever.
          if (err?.status === 401 || err?.status === 403 || err?.status === 400) {
            pushed += 1; // drop, will not succeed later
            continue;
          }
          // Server unreachable mid-flush: requeue remaining and stop.
          await enqueueAction(action.kind, action.payload);
        }
      }
      const remaining = await pendingActionCount();
      if (remaining === 0) break;
      actions = await takePendingActions();
    }
  } finally {
    flushing = false;
    notify();
  }
  return pushed;
}
