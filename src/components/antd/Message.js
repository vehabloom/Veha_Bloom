import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SEMANTIC_COLORS, useAntTheme } from './theme';

const AUTO_DISMISS_MS = 2800;

let nextId = 1;
let toasts = [];
const listeners = new Set();
const timers = new Map();

function notify() {
  const snapshot = [...toasts];
  listeners.forEach((listener) => listener(snapshot));
}

function dismiss(id) {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  const prevLen = toasts.length;
  toasts = toasts.filter((item) => item.id !== id);
  if (toasts.length !== prevLen) {
    notify();
  }
}

function pushToast(type, text) {
  const id = nextId++;
  const item = {
    id,
    type,
    text: text === undefined || text === null ? '' : String(text),
  };
  toasts = [...toasts, item];
  notify();

  const timer = setTimeout(() => {
    dismiss(id);
  }, AUTO_DISMISS_MS);
  timers.set(id, timer);

  return () => dismiss(id);
}

function subscribe(listener) {
  listeners.add(listener);
  listener([...toasts]);
  return () => {
    listeners.delete(listener);
  };
}

export const message = {
  success: (text) => pushToast('success', text),
  error: (text) => pushToast('error', text),
  info: (text) => pushToast('info', text),
  warning: (text) => pushToast('warning', text),
};

const ICON_NAME = {
  success: 'checkmark-circle',
  error: 'close-circle',
  warning: 'warning',
  info: 'information-circle',
};

function getBadgeColor(type, theme) {
  const mode = theme.isDark ? 'dark' : 'light';
  switch (type) {
    case 'success':
      return SEMANTIC_COLORS.success[mode].solid;
    case 'error':
      return SEMANTIC_COLORS.danger[mode].solid;
    case 'warning':
      return SEMANTIC_COLORS.warning[mode].solid;
    case 'info':
    default:
      return theme.isDark ? '#60a5fa' : '#1677ff';
  }
}

export function AntMessageHost() {
  const theme = useAntTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState([]);

  useEffect(() => subscribe(setItems), []);

  if (items.length === 0) {
    return null;
  }

  const fontStyle = theme.fontFamily ? { fontFamily: theme.fontFamily } : null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { top: Math.max(16, insets.top + 8) }]}
    >
      {items.map((item) => {
        const badgeColor = getBadgeColor(item.type, theme);
        const iconName = ICON_NAME[item.type] || ICON_NAME.info;
        return (
          <View
            key={item.id}
            style={[
              styles.pill,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              Platform.OS === 'web'
                ? {
                    boxShadow: theme.isDark
                      ? '0 6px 16px rgba(0,0,0,0.45)'
                      : '0 4px 12px rgba(0,0,0,0.12)',
                  }
                : null,
              Platform.OS === 'android' ? { elevation: 4 } : null,
              Platform.OS === 'ios'
                ? {
                    shadowColor: '#000',
                    shadowOpacity: 0.14,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                  }
                : null,
            ]}
          >
            <Ionicons name={iconName} size={18} color={badgeColor} style={styles.icon} />
            <Text style={[styles.text, { color: theme.text }, fontStyle]}>
              {item.text}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
    gap: 8,
    paddingHorizontal: 16,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    maxWidth: 420,
  },
  icon: {
    flexShrink: 0,
  },
  text: {
    fontSize: 13,
    flexShrink: 1,
    minWidth: 0,
  },
});

export default message;
