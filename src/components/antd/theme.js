import { Platform } from 'react-native';
import { useApp } from '../../context/AppContext';

export const DEFAULT_ANT_THEME = {
  id: 'crimson',
  label: 'Crimson',
  primary: '#991b1b',
  primaryLight: '#fef2f2',
  bg: '#f5f6f8',
  surface: '#ffffff',
  text: '#1A1A1A',
  muted: '#6b7280',
  border: '#e5e7eb',
  fontFamily:
    Platform.OS === 'web'
      ? '"Plus Jakarta Sans", Poppins, -apple-system, sans-serif'
      : undefined,
  brandFontFamily:
    Platform.OS === 'web'
      ? 'Poppins, "Plus Jakarta Sans", -apple-system, sans-serif'
      : undefined,
  radius: { sm: 6, md: 8, pill: 999 },
  isDark: false,
};

export function useAntTheme() {
  const ctx = useApp();
  const raw = (ctx && ctx.theme) || DEFAULT_ANT_THEME;
  return {
    ...DEFAULT_ANT_THEME,
    ...raw,
    isDark: Boolean(raw.isDark),
  };
}

export const SEMANTIC_COLORS = {
  danger: {
    light: { bg: '#fef2f2', text: '#dc2626', border: '#fecaca', solid: '#dc2626' },
    dark: { bg: '#450a0a', text: '#f87171', border: '#991b1b', solid: '#ef4444' },
  },
  success: {
    light: { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0', solid: '#16a34a' },
    dark: { bg: '#052e16', text: '#4ade80', border: '#166534', solid: '#22c55e' },
  },
  warning: {
    light: { bg: '#fffbeb', text: '#d97706', border: '#fde68a', solid: '#d97706' },
    dark: { bg: '#451a03', text: '#fbbf24', border: '#92400e', solid: '#f59e0b' },
  },
};
