/**
 * Mucusless & Mental Science Healing - design system.
 * Earthy, grounding palette; calm serif headers + clean sans body.
 * All interactive elements honour the 48x48 minimum tap target.
 */

export const COLORS = {
  forest: '#1B3B2B',
  forestDeep: '#12291E',
  forestSoft: '#2E5A43',
  sand: '#F5F2EB',
  sandDeep: '#EDE7DB',
  sage: '#7A9A82',
  sageLight: '#B9CDBB',
  sageMist: '#E4ECE5',
  terracotta: '#C85A32',
  terracottaSoft: '#F3E0D5',
  gold: '#D4A359',
  goldSoft: '#F5E9D2',
  ink: '#2A2622',
  body: '#3D3833',
  muted: '#8A8177',
  white: '#FFFFFF',
  danger: '#C85A32',
  success: '#4E7D5B',
  nightSky: '#14243A',
} as const;

/** Ambient time-of-day gradients for the 4 rhythm windows. */
export const WINDOW_SKIES = {
  morning: { colors: ['#F5E9D2', '#F5F2EB', '#D4A359'], key: 'morning' },
  midday: { colors: ['#E4ECE5', '#F5F2EB', '#7A9A82'], key: 'midday' },
  evening: { colors: ['#F3E0D5', '#F5F2EB', '#C85A32'], key: 'evening' },
  overnight: { colors: ['#12291E', '#14243A', '#1B3B2B'], key: 'overnight' },
} as const;

export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const RADIUS = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const FONTS = {
  serif: 'CormorantGaramond_600SemiBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  label: 'Inter_600SemiBold',
} as const;

export const TYPE = {
  hero: { fontFamily: FONTS.serif, fontSize: 34, lineHeight: 42, color: COLORS.forest } as const,
  h1: { fontFamily: FONTS.serif, fontSize: 28, lineHeight: 34, color: COLORS.forest } as const,
  h2: { fontFamily: FONTS.serif, fontSize: 22, lineHeight: 28, color: COLORS.forest } as const,
  h3: { fontFamily: FONTS.semibold, fontSize: 17, lineHeight: 24, color: COLORS.forest } as const,
  body: { fontFamily: FONTS.body, fontSize: 15, lineHeight: 23, color: COLORS.body } as const,
  small: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19, color: COLORS.muted } as const,
  label: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 16, color: COLORS.muted } as const,
};

/** Tailwind-like semantic tokens for the tab bar and screens. */
export const LAYOUT = {
  screenPadding: 20,
  tapMin: 48,
  cardGap: 14,
} as const;

export type WindowKey = 'morning' | 'midday' | 'evening' | 'overnight';

export const MILESTONE_KEYS = ['loosening', 'sweeping', 'lightening', 'aligned_vitality'] as const;
