import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SEMANTIC_COLORS, useAntTheme } from './theme';

const SIZE_MAP = {
  small: { paddingVertical: 4, paddingHorizontal: 10, fontSize: 12, minHeight: 28, gap: 5 },
  middle: { paddingVertical: 7, paddingHorizontal: 14, fontSize: 14, minHeight: 36, gap: 6 },
  large: { paddingVertical: 10, paddingHorizontal: 18, fontSize: 15, minHeight: 44, gap: 8 },
};

export default function Button({
  type = 'default',
  size = 'middle',
  loading = false,
  disabled = false,
  icon = null,
  onPress,
  style,
  textStyle,
  children,
}) {
  const theme = useAntTheme();
  const isDisabled = disabled || loading;
  const metrics = SIZE_MAP[size] || SIZE_MAP.middle;
  const dangerPalette = theme.isDark ? SEMANTIC_COLORS.danger.dark : SEMANTIC_COLORS.danger.light;

  const getVariantStyles = (pressed) => {
    const baseOpacity = isDisabled ? 0.5 : pressed ? 0.82 : 1;

    switch (type) {
      case 'primary':
        return {
          container: {
            backgroundColor: theme.primary,
            borderColor: theme.primary,
            borderWidth: 1,
            opacity: baseOpacity,
          },
          text: { color: '#ffffff' },
        };
      case 'danger':
        return {
          container: {
            backgroundColor: dangerPalette.solid,
            borderColor: dangerPalette.solid,
            borderWidth: 1,
            opacity: baseOpacity,
          },
          text: { color: '#ffffff' },
        };
      case 'dashed':
        return {
          container: {
            backgroundColor: pressed && !isDisabled ? theme.bg : theme.surface,
            borderColor: theme.border,
            borderWidth: 1,
            borderStyle: 'dashed',
            opacity: baseOpacity,
          },
          text: { color: theme.text },
        };
      case 'text':
        return {
          container: {
            backgroundColor: pressed && !isDisabled ? theme.bg : 'transparent',
            borderColor: 'transparent',
            borderWidth: 1,
            opacity: baseOpacity,
          },
          text: { color: theme.text },
        };
      case 'default':
      default:
        return {
          container: {
            backgroundColor: pressed && !isDisabled ? theme.bg : theme.surface,
            borderColor: theme.border,
            borderWidth: 1,
            opacity: baseOpacity,
          },
          text: { color: theme.text },
        };
    }
  };

  const renderContent = (textColor) => {
    const hasTextChildren = typeof children === 'string' || typeof children === 'number';
    return (
      <View style={[styles.inner, { gap: metrics.gap }]}>
        {loading ? (
          <View style={styles.iconWrap}>
            <ActivityIndicator size="small" color={textColor} />
          </View>
        ) : icon ? (
          <View style={styles.iconWrap}>
            {typeof icon === 'string' ? (
              <Text
                style={[
                  styles.iconText,
                  { color: textColor, fontSize: metrics.fontSize, fontFamily: theme.fontFamily },
                ]}
              >
                {icon}
              </Text>
            ) : (
              icon
            )}
          </View>
        ) : null}
        {children !== null && children !== undefined ? (
          hasTextChildren ? (
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { color: textColor, fontSize: metrics.fontSize, fontFamily: theme.fontFamily },
                textStyle,
              ]}
            >
              {children}
            </Text>
          ) : (
            children
          )
        ) : null}
      </View>
    );
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => {
        const variant = getVariantStyles(pressed);
        return [
          styles.base,
          {
            minHeight: metrics.minHeight,
            paddingVertical: metrics.paddingVertical,
            paddingHorizontal: metrics.paddingHorizontal,
          },
          variant.container,
          Platform.OS === 'web'
            ? { cursor: isDisabled ? 'not-allowed' : 'pointer', userSelect: 'none' }
            : null,
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const variant = getVariantStyles(pressed);
        return renderContent(variant.text.color);
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
    minWidth: 0,
    maxWidth: '100%',
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  label: {
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
  iconText: {
    fontWeight: '600',
  },
});
