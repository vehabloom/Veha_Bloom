import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Button from './Button';
import Modal from './Modal';
import { SEMANTIC_COLORS, useAntTheme } from './theme';

let nextId = 1;
let queue = [];
const listeners = new Set();

function notify() {
  const current = queue[0] || null;
  listeners.forEach((listener) => listener(current));
}

function subscribe(listener) {
  listeners.add(listener);
  listener(queue[0] || null);
  return () => {
    listeners.delete(listener);
  };
}

function resolveCurrent(result) {
  const current = queue[0];
  if (!current) return;
  queue = queue.slice(1);
  notify();
  current.resolve(Boolean(result));
}

export function confirm(options = {}) {
  const {
    title = 'Confirm',
    content = '',
    okText = 'Confirm',
    cancelText = 'Cancel',
    danger = false,
  } = options || {};

  return new Promise((resolve) => {
    queue = [
      ...queue,
      {
        id: nextId++,
        title,
        content,
        okText,
        cancelText,
        danger: Boolean(danger),
        resolve,
      },
    ];
    notify();
  });
}

export function AntConfirmHost() {
  const theme = useAntTheme();
  const [current, setCurrent] = useState(null);

  useEffect(() => subscribe(setCurrent), []);

  if (!current) {
    return null;
  }

  const mode = theme.isDark ? 'dark' : 'light';
  const badgeColor = current.danger
    ? SEMANTIC_COLORS.warning[mode].solid
    : theme.isDark
      ? '#60a5fa'
      : '#1677ff';
  const iconName = current.danger ? 'warning' : 'information-circle';
  const fontStyle = theme.fontFamily ? { fontFamily: theme.fontFamily } : null;

  const titleNode = (
    <View style={styles.titleRow}>
      <Ionicons name={iconName} size={22} color={badgeColor} style={styles.titleIcon} />
      <Text style={[styles.titleText, { color: theme.text }, fontStyle]} numberOfLines={2}>
        {current.title}
      </Text>
    </View>
  );

  const footerNode = (
    <>
      <Button type="default" onPress={() => resolveCurrent(false)}>
        {current.cancelText}
      </Button>
      <Button
        type={current.danger ? 'danger' : 'primary'}
        onPress={() => resolveCurrent(true)}
      >
        {current.okText}
      </Button>
    </>
  );

  return (
    <Modal
      open={Boolean(current)}
      width={380}
      title={titleNode}
      onClose={() => resolveCurrent(false)}
      footer={footerNode}
    >
      {typeof current.content === 'string' || typeof current.content === 'number' ? (
        <Text style={[styles.contentText, { color: theme.muted }, fontStyle]}>
          {current.content}
        </Text>
      ) : (
        current.content
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  titleIcon: {
    flexShrink: 0,
  },
  titleText: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    minWidth: 0,
  },
  contentText: {
    fontSize: 14,
    lineHeight: 20,
  },
});

export default confirm;
