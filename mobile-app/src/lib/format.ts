import { Platform, Share } from 'react-native';

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatMinutes(seconds: number): string {
  const m = Math.round(seconds / 60);
  return `${m} min`;
}

export function formatDate(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatExpiry(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const days = Math.ceil((d.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'expired';
  return `${days} day${days === 1 ? '' : 's'} left`;
}

export const CATEGORY_LABELS: Record<string, string> = {
  morning_alignment: 'Morning Alignment',
  emotional_clearing: 'Emotional Clearing',
  evening_sleep: 'Evening Stillness',
  mental_science: 'Mental Science',
  morning_tea: 'Morning Tea',
  evening_herb: 'Evening Herb',
  salad_green: 'Salad Green',
  nutritional: 'Nutritional',
  purgative: 'Purgative',
  general: 'General',
};

/** One-tap native/social share for the daily quote (text share on all platforms). */
export async function shareQuote(quoteText: string, author: string): Promise<void> {
  const message = `"${quoteText}"\n- ${author}\n\nShared from the Mucusless & Mental Science Healing app.`;
  if (Platform.OS === 'web') {
    const nav = navigator as any;
    if (nav.share) {
      try {
        await nav.share({ text: message });
        return;
      } catch {
        // user cancelled or unsupported - fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // clipboard blocked - nothing else to do on web
    }
    return;
  }
  await Share.share({ message });
}
