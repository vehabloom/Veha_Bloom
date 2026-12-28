import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useAntTheme } from './theme';

export default function Card({
  title,
  extra,
  bordered = true,
  style,
  bodyStyle,
  children,
}) {
  const theme = useAntTheme();
  const hasHeader = title !== undefined && title !== null || (extra !== undefined && extra !== null);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderWidth: bordered ? 1 : 0,
        },
        !bordered && Platform.OS === 'web'
          ? { boxShadow: theme.isDark ? '0 2px 8px rgba(0,0,0,0.35)' : '0 1px 4px rgba(0,0,0,0.08)' }
          : null,
        !bordered && Platform.OS === 'android' ? { elevation: 2 } : null,
        !bordered && Platform.OS === 'ios'
          ? {
              shadowColor: '#000',
              shadowOpacity: theme.isDark ? 0.3 : 0.08,
              shadowRadius: 6,
              shadowOffset: { width: 0, height: 2 },
            }
          : null,
        style,
      ]}
    >
      {hasHeader ? (
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={styles.titleWrap}>
            {typeof title === 'string' || typeof title === 'number' ? (
              <Text
                style={[styles.title, { color: theme.text, fontFamily: theme.brandFontFamily }]}
                numberOfLines={1}
              >
                {title}
              </Text>
            ) : (
              title
            )}
          </View>
          {extra !== undefined && extra !== null ? (
            <View style={styles.extraWrap}>
              {typeof extra === 'string' || typeof extra === 'number' ? (
                <Text style={[styles.extraText, { color: theme.primary, fontFamily: theme.fontFamily }]}>
                  {extra}
                </Text>
              ) : (
                extra
              )}
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.body, bodyStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 8,
    overflow: 'hidden',
    minWidth: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  extraWrap: {
    flexShrink: 0,
  },
  extraText: {
    fontSize: 13,
    fontWeight: '500',
  },
  body: {
    padding: 16,
    minWidth: 0,
  },
});
