import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logout } from '../services/auth';

const THEME_STORAGE_KEY = 'veha_theme';

const FONT_FAMILY =
  Platform.OS === 'web'
    ? '"Plus Jakarta Sans", Poppins, -apple-system, sans-serif'
    : undefined;

const BRAND_FONT_FAMILY =
  Platform.OS === 'web'
    ? 'Poppins, "Plus Jakarta Sans", -apple-system, sans-serif'
    : undefined;

const RADIUS = { sm: 6, md: 8, pill: 999 };

const LIGHT_BASE = {
  bg: '#f5f6f8',
  surface: '#ffffff',
  text: '#1A1A1A',
  muted: '#6b7280',
  border: '#e5e7eb',
  fontFamily: FONT_FAMILY,
  brandFontFamily: BRAND_FONT_FAMILY,
  radius: RADIUS,
  isDark: false,
};

export const THEMES = {
  red: {
    id: 'red',
    name: 'Red',
    label: 'Red',
    ...LIGHT_BASE,
    primary: '#991b1b',
    primaryLight: '#fef2f2',
  },
  green: {
    id: 'green',
    name: 'Green',
    label: 'Green',
    ...LIGHT_BASE,
    primary: '#166534',
    primaryLight: '#f0fdf4',
  },
  orange: {
    id: 'orange',
    name: 'Orange',
    label: 'Orange',
    ...LIGHT_BASE,
    primary: '#ea580c',
    primaryLight: '#fff7ed',
  },
};

const LEGACY_THEME_MAP = {
  crimson: 'red',
  forest: 'green',
  amber: 'orange',
};

function normalizeThemeId(id) {
  if (id && THEMES[id]) return id;
  if (id && LEGACY_THEME_MAP[id]) return LEGACY_THEME_MAP[id];
  return 'red';
}

const AppContext = createContext({
  user: null,
  setUser: () => {},
  signOut: async () => {},
  refreshTick: 0,
  triggerRefresh: () => {},
  theme: THEMES.red,
  themeId: 'red',
  setThemeId: () => {},
  THEMES,
});

export function AppProvider({ children, initialUser = null }) {
  const [user, setUser] = useState(initialUser);
  const [refreshTick, setRefreshTick] = useState(0);
  const [themeId, setThemeIdState] = useState('red');

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!mounted || !saved) return;
        const normalized = normalizeThemeId(saved);
        setThemeIdState(normalized);
        if (normalized !== saved) {
          AsyncStorage.setItem(THEME_STORAGE_KEY, normalized).catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeId = useCallback((nextId) => {
    const normalized = normalizeThemeId(nextId);
    setThemeIdState(normalized);
    AsyncStorage.setItem(THEME_STORAGE_KEY, normalized).catch(() => {});
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((prev) => prev + 1);
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
  }, []);

  const theme = THEMES[themeId] || THEMES.red;

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        signOut,
        refreshTick,
        triggerRefresh,
        theme,
        themeId,
        setThemeId,
        THEMES,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
