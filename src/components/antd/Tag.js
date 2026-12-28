import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SEMANTIC_COLORS, useAntTheme } from './theme';

function isHexColor(value) {
  return typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

function expandHex(hex) {
  const clean = hex.trim();
  if (clean.length === 4) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return clean;
}

export default function Tag({ color = 'default', children, style }) {
  const theme = useAntTheme();
  const mode = theme.isDark ? 'dark' : 'light';

  const getTagPalette = () => {
    switch (color) {
      case 'primary':
        return {
          bg: theme.primaryLight,
          text: theme.primary,
          border: theme.primary,
        };
      case 'success':
        return SEMANTIC_COLORS.success[mode];
      case 'warning':
        return SEMANTIC_COLORS.warning[mode];
      case 'error':
        return SEMANTIC_COLORS.danger[mode];
      case 'default':
      case undefined:
      case null:
        return {
          bg: theme.bg,
          text: theme.text,
          border: theme.border,
        };
      default: {
        if (isHexColor(color)) {
          const fullHex = expandHex(color);
          return {
            bg: `${fullHex}${theme.isDark ? '26' : '18'}`,
            text: fullHex,
            border: `${fullHex}55`,
          };
        }
        return {
          bg: theme.bg,
          text: color,
          border: theme.border,
        };
      }
    }
  };

  const palette = getTagPalette();
  const isTextChild = typeof children === 'string' || typeof children === 'number';

  return (
    <View
      style={[
        styles.tag,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      {isTextChild ? (
        <Text style={[styles.text, { color: palette.text, fontFamily: theme.fontFamily }]} numberOfLines={1}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  text: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 18,
  },
});
