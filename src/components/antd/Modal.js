import React from 'react';
import {
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAntTheme } from './theme';

export default function Modal({
  open = false,
  title,
  onClose,
  footer,
  width = 480,
  fullScreen = false,
  bodyStyle,
  children,
}) {
  const theme = useAntTheme();
  const hasHeader = (title !== undefined && title !== null) || Boolean(onClose);

  return (
    <RNModal
      visible={Boolean(open)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, fullScreen ? styles.overlayFullScreen : null]}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityLabel="Close modal"
        />

        <View
          style={[
            styles.dialog,
            {
              maxWidth: width,
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
            fullScreen ? styles.dialogFullScreen : null,
            !fullScreen && Platform.OS === 'web'
              ? {
                  boxShadow: theme.isDark
                    ? '0 12px 32px rgba(0,0,0,0.6)'
                    : '0 8px 28px rgba(0,0,0,0.16)',
                }
              : null,
            !fullScreen && Platform.OS === 'android' ? { elevation: 8 } : null,
            !fullScreen && Platform.OS === 'ios'
              ? {
                  shadowColor: '#000',
                  shadowOpacity: 0.2,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 6 },
                }
              : null,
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
              {onClose ? (
                <Pressable
                  onPress={onClose}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  style={({ pressed }) => [
                    styles.closeBtn,
                    {
                      backgroundColor: pressed ? theme.bg : 'transparent',
                    },
                    Platform.OS === 'web'
                      ? { cursor: 'pointer', userSelect: 'none' }
                      : null,
                  ]}
                >
                  <Text style={[styles.closeIcon, { color: theme.muted, fontFamily: theme.fontFamily }]}>✕</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <ScrollView
            style={[styles.bodyScroll, fullScreen ? styles.bodyScrollFullScreen : null]}
            contentContainerStyle={[
              styles.bodyContent,
              fullScreen ? styles.bodyContentFullScreen : null,
              bodyStyle,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>

          {footer !== undefined && footer !== null ? (
            <View style={[styles.footer, { borderTopColor: theme.border }]}>
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  overlayFullScreen: {
    padding: 0,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  dialog: {
    width: '100%',
    maxHeight: '88%',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dialogFullScreen: {
    flex: 1,
    width: '100%',
    height: '100%',
    maxWidth: '100%',
    maxHeight: '100%',
    borderRadius: 0,
    borderWidth: 0,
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
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  closeIcon: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 18,
    textAlign: 'center',
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyScrollFullScreen: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
  },
  bodyContentFullScreen: {
    flexGrow: 1,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 8,
  },
});
