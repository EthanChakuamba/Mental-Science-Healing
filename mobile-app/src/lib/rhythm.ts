import type { WindowKey } from '../theme';

/**
 * Daily Rhythm windows (client mirror of the backend engine):
 *   morning   - wake-up to 12:00 (Alignment & Water Fast)
 *   midday    - 12:00 to 16:00 (Fruit & Juice)
 *   evening   - 16:00 to 19:00 (Salad & Herb)
 *   overnight - 19:00 to wake-up (Cellular Renewal)
 */

export const WINDOW_META: Record<WindowKey, { label: string; hours: string; essence: string }> = {
  morning: { label: 'Morning Alignment', hours: 'Wake-up - 12:00 PM', essence: 'Water first. Herbal tea. Stillness before noise.' },
  midday: { label: 'Midday Fruit Window', hours: '12:00 PM - 4:00 PM', essence: 'Break the fast gently with ripe, water-rich fruit.' },
  evening: { label: 'Evening Salad & Herb', hours: '4:00 PM - 7:00 PM', essence: 'Starchless greens, chewed well, finished before 7:00 PM.' },
  overnight: { label: 'Overnight Renewal', hours: '7:00 PM - Wake-up', essence: 'The deepest cleansing happens while you rest.' },
};

export const WINDOW_ORDER: WindowKey[] = ['morning', 'midday', 'evening', 'overnight'];

export function currentWindowKey(date = new Date()): WindowKey {
  const h = date.getHours();
  if (h >= 6 && h < 12) return 'morning';
  if (h >= 12 && h < 16) return 'midday';
  if (h >= 16 && h < 19) return 'evening';
  return 'overnight';
}

export function greetingFor(date = new Date(), name?: string | null): string {
  const h = date.getHours();
  const who = name ? `, ${name.split(' ')[0]}` : '';
  if (h < 12) return `Good morning${who}`;
  if (h < 16) return `Good day${who}`;
  if (h < 19) return `Good evening${who}`;
  return `Good night${who}`;
}
