import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SEMANTIC_COLORS, useAntTheme } from './theme';

const Input = React.forwardRef(function Input(
  {
    label,
    prefix,
    suffix,
    error,
    style,
    containerStyle,
    inputStyle,
    compact = false,
    editable = true,
    multiline = false,
    onFocus,
    onBlur,
    placeholderTextColor,
    ...rest
  },
  ref
) {
  const theme = useAntTheme();
  const [focused, setFocused] = useState(false);
  const dangerPalette = theme.isDark ? SEMANTIC_COLORS.danger.dark : SEMANTIC_COLORS.danger.light;

  const borderColor = error
    ? dangerPalette.solid
    : focused
    ? theme.primary
    : theme.border;

  const handleFocus = (e) => {
    setFocused(true);
    if (onFocus) onFocus(e);
  };

  const handleBlur = (e) => {
    setFocused(false);
    if (onBlur) onBlur(e);
  };

  return (
    <View style={[styles.wrapper, style]}>
      {label !== undefined && label !== null ? (
        typeof label === 'string' || typeof label === 'number' ? (
          <Text style={[styles.label, { color: theme.text, fontFamily: theme.fontFamily }]}>{label}</Text>
        ) : (
          <View style={styles.labelNode}>{label}</View>
        )
      ) : null}

      <View
        style={[
          styles.inputBox,
          compact && !multiline ? styles.inputBoxCompact : null,
          {
            backgroundColor: !editable
              ? theme.bg
              : theme.isDark
              ? theme.bg
              : theme.surface,
            borderColor,
            opacity: editable ? 1 : 0.7,
            alignItems: multiline ? 'flex-start' : 'center',
          },
          containerStyle,
        ]}
      >
        {prefix !== undefined && prefix !== null ? (
          <View style={[styles.affix, multiline ? styles.affixMultiline : null]}>
            {typeof prefix === 'string' || typeof prefix === 'number' ? (
              <Text style={[styles.affixText, { color: theme.muted, fontFamily: theme.fontFamily }]}>{prefix}</Text>
            ) : (
              prefix
            )}
          </View>
        ) : null}

        <TextInput
          ref={ref}
          {...rest}
          editable={editable}
          multiline={multiline}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholderTextColor={placeholderTextColor || theme.muted}
          style={[
            styles.input,
            compact && !multiline ? styles.inputCompact : null,
            { color: theme.text, fontFamily: theme.fontFamily },
            multiline ? styles.multilineInput : null,
            Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
            inputStyle,
          ]}
        />

        {suffix !== undefined && suffix !== null ? (
          <View style={[styles.affix, multiline ? styles.affixMultiline : null]}>
            {typeof suffix === 'string' || typeof suffix === 'number' ? (
              <Text style={[styles.affixText, { color: theme.muted, fontFamily: theme.fontFamily }]}>{suffix}</Text>
            ) : (
              suffix
            )}
          </View>
        ) : null}
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: dangerPalette.text, fontFamily: theme.fontFamily }]}>{error}</Text>
      ) : null}
    </View>
  );
});

export default Input;

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    minWidth: 0,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
  },
  labelNode: {
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 11,
    minHeight: 38,
    gap: 8,
  },
  inputBoxCompact: {
    minHeight: 32,
    height: 32,
    paddingHorizontal: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 7,
    minWidth: 0,
  },
  inputCompact: {
    fontSize: 13,
    paddingVertical: 0,
    textAlignVertical: 'center',
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
    paddingTop: 8,
  },
  affix: {
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  affixMultiline: {
    paddingTop: 8,
  },
  affixText: {
    fontSize: 13,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
  },
});
