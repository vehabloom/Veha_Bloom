import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAntTheme } from './theme';
import AntInput from './Input';
import AntModal from './Modal';

function normalizeOption(opt) {
  if (opt && typeof opt === 'object') {
    const val = opt.value !== undefined ? opt.value : opt.label;
    const lbl = opt.label !== undefined ? opt.label : val;
    return { label: String(lbl ?? ''), value: val };
  }
  return { label: String(opt ?? ''), value: opt };
}

export default function Select({
  label,
  value,
  options = [],
  placeholder = 'Select...',
  onChange,
  searchable = false,
  style,
}) {
  const theme = useAntTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const normalizedOptions = useMemo(
    () => (Array.isArray(options) ? options.map(normalizeOption) : []),
    [options]
  );

  const selectedOption = useMemo(
    () => normalizedOptions.find((opt) => opt.value === value) || null,
    [normalizedOptions, value]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!searchable || !q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        String(opt.value ?? '').toLowerCase().includes(q)
    );
  }, [normalizedOptions, searchable, search]);

  const handleOpen = () => {
    setSearch('');
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setSearch('');
  };

  const handleSelect = (optValue) => {
    if (onChange) onChange(optValue);
    handleClose();
  };

  const modalTitle =
    typeof label === 'string' || typeof label === 'number' ? label : placeholder;

  return (
    <View style={[styles.wrapper, style]}>
      {label !== undefined && label !== null ? (
        typeof label === 'string' || typeof label === 'number' ? (
          <Text style={[styles.label, { color: theme.text, fontFamily: theme.fontFamily }]}>{label}</Text>
        ) : (
          <View style={styles.labelNode}>{label}</View>
        )
      ) : null}

      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={
          selectedOption ? `${modalTitle}: ${selectedOption.label}` : String(modalTitle)
        }
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: theme.surface,
            borderColor: open ? theme.primary : theme.border,
            opacity: pressed ? 0.85 : 1,
          },
          Platform.OS === 'web' ? { cursor: 'pointer', userSelect: 'none' } : null,
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.triggerText,
            {
              color: selectedOption ? theme.text : theme.muted,
              fontFamily: theme.fontFamily,
            },
          ]}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={theme.muted} />
      </Pressable>

      <AntModal
        open={open}
        title={modalTitle}
        onClose={handleClose}
        width={400}
      >
        {searchable ? (
          <AntInput
            compact
            value={search}
            onChangeText={setSearch}
            placeholder="Search..."
            prefix={<Ionicons name="search" size={15} color={theme.muted} />}
            style={styles.searchWrap}
          />
        ) : null}

        {filteredOptions.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyText, { color: theme.muted, fontFamily: theme.fontFamily }]}>
              No options found
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filteredOptions.map((opt, idx) => {
              const active = opt.value === value;
              return (
                <Pressable
                  key={`${String(opt.value)}-${idx}`}
                  onPress={() => handleSelect(opt.value)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: active
                        ? theme.primaryLight
                        : pressed
                        ? theme.bg
                        : 'transparent',
                    },
                    Platform.OS === 'web'
                      ? { cursor: 'pointer', userSelect: 'none' }
                      : null,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.optionText,
                      {
                        color: active ? theme.primary : theme.text,
                        fontWeight: active ? '600' : '400',
                        fontFamily: theme.fontFamily,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {active ? (
                    <Ionicons name="checkmark" size={18} color={theme.primary} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </AntModal>
    </View>
  );
}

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
  trigger: {
    height: 38,
    minHeight: 38,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  triggerText: {
    flex: 1,
    fontSize: 14,
  },
  searchWrap: {
    marginBottom: 10,
  },
  list: {
    gap: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 6,
    gap: 8,
  },
  optionText: {
    flex: 1,
    fontSize: 14,
  },
  emptyWrap: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
  },
});
