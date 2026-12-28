import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAntTheme } from './theme';

export default function Segmented({
  options = [],
  value,
  onChange,
  block = false,
  style,
}) {
  const theme = useAntTheme();

  const normalized = options.map((opt) =>
    typeof opt === 'object' && opt !== null
      ? { label: opt.label, value: opt.value }
      : { label: String(opt), value: opt }
  );

  return (
    <View
      style={[
        styles.track,
        !block ? styles.trackWrap : null,
        {
          backgroundColor: theme.bg,
          borderColor: theme.border,
          alignSelf: block ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {normalized.map((item) => {
        const active = item.value === value;
        return (
          <Pressable
            key={String(item.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active && onChange) {
                onChange(item.value);
              }
            }}
            style={({ pressed }) => [
              styles.item,
              block ? styles.itemBlock : null,
              active
                ? [
                    styles.itemActive,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    },
                    Platform.OS === 'web'
                      ? {
                          boxShadow: theme.isDark
                            ? '0 1px 2px rgba(0,0,0,0.4)'
                            : '0 1px 2px rgba(0,0,0,0.06)',
                        }
                      : null,
                    Platform.OS === 'android' ? { elevation: 1 } : null,
                  ]
                : { opacity: pressed ? 0.7 : 1 },
              Platform.OS === 'web'
                ? { cursor: 'pointer', userSelect: 'none' }
                : null,
            ]}
          >
            {typeof item.label === 'string' || typeof item.label === 'number' ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: active ? theme.text : theme.muted,
                    fontWeight: active ? '600' : '500',
                    fontFamily: theme.fontFamily,
                  },
                ]}
              >
                {item.label}
              </Text>
            ) : (
              item.label
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    borderRadius: 8,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  trackWrap: {
    flexWrap: 'wrap',
  },
  item: {
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  itemBlock: {
    flex: 1,
    minWidth: 0,
  },
  itemActive: {},
  label: {
    fontSize: 13,
    textAlign: 'center',
    flexShrink: 1,
  },
});
