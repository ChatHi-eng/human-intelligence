// Palam theme, after the slop.ooo concept (November 2026): white paper, dark
// ink, one bright green. Square corners, thin rules, and a hard-edged main
// button. Headlines are Space Grotesk, set large and tight; everything else
// is Inter. Every screen and component pulls from here; no magic numbers in
// component files.

export const colors = {
  background: '#FFFFFF',
  surface: '#F3F6F3',
  surfaceAlt: '#E8EDE9',
  border: '#DCE1DD',
  // "Ink": text, outlines, and the dark panels.
  textPrimary: '#101F2C',
  textSecondary: '#46524F',
  textMuted: '#53605F',
  // The green is a FILL. Text on it is ink (onAccent), never white, and it
  // is never used as a text colour on white: it is far too light to read.
  accent: '#86ED82',
  onAccent: '#101F2C',
  // Green for small text and icons on white.
  accentInk: '#1C6B2F',
  accentSoft: '#E4FAE3',
  // Rules drawn on an ink panel.
  inkLine: '#40505B',
  onInkMuted: '#E0E8E3',
  success: '#1C6B2F',
  successSoft: '#E4FAE3',
  warning: '#8A5A0B',
  warningSoft: '#FBF1DC',
  danger: '#C0392B',
  dangerSoft: '#FBEAE7',
  overlay: 'rgba(16,31,44,0.55)',
  shadow: 'rgba(0,0,0,0.06)',
} as const;

// Soft grounds for an expert who has no photo yet, picked by name so the
// same person always gets the same one.
export const portraitTints = [
  { background: '#F5DDD3', ink: '#7A3A20' },
  { background: '#D9E6F5', ink: '#1F4A7A' },
  { background: '#F3E6C4', ink: '#6B4A0B' },
  { background: '#DCEBDD', ink: '#2C5A33' },
  { background: '#E8DDF2', ink: '#51357A' },
  { background: '#F2DCE4', ink: '#7A2F4A' },
] as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

// Square. Only a true circle (an avatar) is round.
export const radius = {
  sm: 0,
  md: 0,
  lg: 0,
  xl: 0,
  pill: 999,
} as const;

// Loaded in app/_layout.tsx. Font families encode weight (static font
// files), so tokens set the family rather than fontWeight: combining both
// breaks weight selection on Android.
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  display: 'SpaceGrotesk_500Medium',
  displayBold: 'SpaceGrotesk_600SemiBold',
} as const;

// Headlines carry the character: large, tight, medium weight. Body text is
// plain and even.
export const typography = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: -1.6 },
  title: { fontFamily: fonts.display, fontSize: 27, lineHeight: 30, letterSpacing: -1.1 },
  heading: { fontFamily: fonts.displayBold, fontSize: 19, lineHeight: 24, letterSpacing: -0.4 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.semiBold, fontSize: 15, lineHeight: 23 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
} as const;

export const shadow = {
  // Cards sit on a hairline, not a shadow.
  card: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  // Things that sit above the page get the hard offset, like the main button.
  floating: {
    borderWidth: 1,
    borderColor: colors.textPrimary,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
} as const;

// The main button's hard edge: a solid ink shadow, down and to the right.
export const hardShadow = { boxShadow: '3px 3px 0px #101F2C' } as const;
export const hardShadowPressed = { boxShadow: '1px 1px 0px #101F2C' } as const;

export const theme = { colors, spacing, radius, typography, fonts, shadow } as const;
export type Theme = typeof theme;
