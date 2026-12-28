import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAntTheme } from './theme';

export default function Empty({
  description = 'No data',
  icon = null,
  style,
}) {
  const theme = useAntTheme();

  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconWrap}>
        {icon !== null && icon !== undefined ? (
          typeof icon === 'string' ? (
            <Ionicons name={icon} size={36} color={theme.muted} />
          ) : (
            icon
          )
        ) : (
          <Ionicons name="cube-outline" size={36} color={theme.muted} />
        )}
      </View>

      {description !== null && description !== undefined ? (
        typeof description === 'string' || typeof description === 'number' ? (
          <Text style={[styles.description, { color: theme.muted, fontFamily: theme.fontFamily }]}>
            {description}
          </Text>
        ) : (
          description
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  iconWrap: {
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    fontSize: 13,
    textAlign: 'center',
  },
});
