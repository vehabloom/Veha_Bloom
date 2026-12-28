import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAntTheme } from './theme';

export default function Statistic({
  title,
  value,
  prefix,
  suffix,
  valueStyle,
  style,
}) {
  const theme = useAntTheme();

  return (
    <View style={[styles.container, style]}>
      {title !== undefined && title !== null ? (
        typeof title === 'string' || typeof title === 'number' ? (
          <Text style={[styles.title, { color: theme.muted, fontFamily: theme.fontFamily }]} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          <View style={styles.titleNode}>{title}</View>
        )
      ) : null}

      <View style={styles.valueRow}>
        {prefix !== undefined && prefix !== null ? (
          typeof prefix === 'string' || typeof prefix === 'number' ? (
            <Text style={[styles.affix, { color: theme.text, fontFamily: theme.fontFamily }, valueStyle]}>
              {prefix}
            </Text>
          ) : (
            <View style={styles.affixNode}>{prefix}</View>
          )
        ) : null}

        {value !== undefined && value !== null ? (
          typeof value === 'string' || typeof value === 'number' ? (
            <Text style={[styles.value, { color: theme.text, fontFamily: theme.fontFamily }, valueStyle]}>
              {value}
            </Text>
          ) : (
            value
          )
        ) : (
          <Text style={[styles.value, { color: theme.muted, fontFamily: theme.fontFamily }, valueStyle]}>—</Text>
        )}

        {suffix !== undefined && suffix !== null ? (
          typeof suffix === 'string' || typeof suffix === 'number' ? (
            <Text style={[styles.suffix, { color: theme.muted, fontFamily: theme.fontFamily }]}>{suffix}</Text>
          ) : (
            <View style={styles.affixNode}>{suffix}</View>
          )
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
  },
  title: {
    fontSize: 13,
    fontWeight: '400',
    marginBottom: 4,
  },
  titleNode: {
    marginBottom: 4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 4,
  },
  value: {
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 30,
  },
  affix: {
    fontSize: 18,
    fontWeight: '600',
  },
  suffix: {
    fontSize: 14,
    fontWeight: '500',
  },
  affixNode: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
