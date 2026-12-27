import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Network from 'expo-network';

export default function OnlineBadge() {
  const [online, setOnline] = useState(
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return undefined;
      const handleOnline = () => setOnline(true);
      const handleOffline = () => setOnline(false);
      setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    let mounted = true;
    let sub;
    (async () => {
      try {
        const s = await Network.getNetworkStateAsync();
        if (mounted) setOnline(!!s.isConnected);
      } catch (e) {}
    })();
    sub = Network.addNetworkStateListener((s) => {
      if (mounted) setOnline(!!s.isConnected);
    });
    return () => {
      mounted = false;
      if (sub && sub.remove) sub.remove();
    };
  }, []);

  return (
    <View style={[styles.badge, online ? styles.on : styles.off]}>
      <Ionicons
        name={online ? 'cloud-done-outline' : 'cloud-offline-outline'}
        size={14}
        color={online ? '#155724' : '#721c24'}
      />
      <Text style={[styles.txt, online ? styles.txtOn : styles.txtOff]}>
        {online ? 'Online' : 'Offline'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-end',
    margin: 8,
  },
  on: { backgroundColor: '#d4edda' },
  off: { backgroundColor: '#f8d7da' },
  txt: { fontSize: 12, fontWeight: '600' },
  txtOn: { color: '#155724' },
  txtOff: { color: '#721c24' },
});
