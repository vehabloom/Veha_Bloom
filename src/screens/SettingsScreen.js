import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getMeta,
  getDashboardStats,
  buildBackupCsv,
  resetLocalDb,
} from '../db';
import { isFirebaseConfigured, syncNow } from '../services/sync';
import { confirmAction, exportCsvFile } from '../services/platform';
import { formatDateTime } from '../utils';
import OnlineBadge from '../components/OnlineBadge';
import { Button, Card, Tag, message } from '../components/antd';
import { useApp } from '../context/AppContext';

const DEFAULT_THEME = {
  primary: '#991b1b',
  primaryLight: '#fef2f2',
  bg: '#f5f6f8',
  surface: '#ffffff',
  text: '#111827',
  muted: '#6b7280',
  border: '#e5e7eb',
  isDark: false,
};

export default function SettingsScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const { user, signOut, refreshTick, triggerRefresh, theme: rawTheme } = useApp();
  const theme = rawTheme || DEFAULT_THEME;

  const [lastSync, setLastSync] = useState(null);
  const [dbStats, setDbStats] = useState({
    customerCount: 0,
    itemCount: 0,
    totalBills: 0,
  });
  const [syncing, setSyncing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [resetting, setResetting] = useState(false);

  const isWide = width >= 768;
  const firebaseReady = isFirebaseConfigured();

  const loadInfo = useCallback(async () => {
    try {
      const [syncRaw, stats] = await Promise.all([
        getMeta('last_sync'),
        getDashboardStats(),
      ]);
      const ts = syncRaw ? Number(syncRaw) : 0;
      setLastSync(ts ? formatDateTime(ts) : 'Never');
      setDbStats({
        customerCount: stats.customerCount || 0,
        itemCount: stats.itemCount || 0,
        totalBills: stats.totalBills || 0,
      });
    } catch (e) {
      setLastSync('Unknown');
    }
  }, []);

  useEffect(() => {
    loadInfo();
  }, [refreshTick, loadInfo]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      loadInfo();
    });
    return unsub;
  }, [navigation, loadInfo]);

  async function handleSync() {
    setSyncing(true);
    try {
      const ok = await syncNow();
      if (!ok) {
        message.info('Firebase not configured — local mode');
      } else {
        message.success('Cloud sync complete');
        triggerRefresh();
      }
    } catch (e) {
      message.error('Sync failed: ' + (e?.message || String(e)));
    } finally {
      setSyncing(false);
      loadInfo();
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const csv = await buildBackupCsv();
      await exportCsvFile('veha_backup.csv', csv);
      message.success('Backup CSV exported');
    } catch (e) {
      message.error('Export failed: ' + (e?.message || String(e)));
    } finally {
      setExporting(false);
    }
  }

  async function handleResetDb() {
    const ok = await confirmAction(
      'Reset Data',
      'Clear local data and restore defaults?'
    );
    if (!ok) return;
    setResetting(true);
    try {
      await resetLocalDb();
      triggerRefresh();
      await loadInfo();
      message.success('Local database reset');
    } catch (e) {
      message.error('Reset failed: ' + (e?.message || String(e)));
    } finally {
      setResetting(false);
    }
  }

  async function handleSignOut() {
    const ok = await confirmAction(
      'Sign Out',
      'Sign out of VEHA?'
    );
    if (!ok) return;
    await signOut();
    message.info('Signed out');
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={[styles.scrollContent, !isWide && styles.scrollContentNarrow]}
    >
      <View style={[styles.topBar, !isWide && styles.topBarNarrow]}>
        {isWide ? (
          <Text style={[styles.title, { color: theme.text }]}>Settings</Text>
        ) : null}
        <OnlineBadge />
      </View>

      <View style={[styles.grid, isWide && styles.gridWide]}>
        {/* Account Card */}
        <Card
          title={
            <View style={styles.cardTitleRow}>
              <Ionicons name="person-outline" size={16} color={theme.text} />
              <Text style={[styles.cardTitleText, { color: theme.text }]}>Account</Text>
            </View>
          }
          style={isWide ? styles.cardWide : undefined}
        >
          <View style={[styles.infoRow, { borderColor: theme.border }]}>
            <Text style={[styles.infoLabel, { color: theme.muted }]}>Signed in as</Text>
            <Text style={[styles.infoValue, { color: theme.text }]} numberOfLines={1}>
              {user?.name || 'Staff'}
            </Text>
          </View>
          <View style={[styles.infoRow, { borderColor: theme.border }]}>
            <Text style={[styles.infoLabel, { color: theme.muted }]}>Email</Text>
            <Text style={[styles.infoValue, { color: theme.text }]} numberOfLines={1}>
              {user?.email || '-'}
            </Text>
          </View>
          <View style={[styles.infoRow, { borderColor: theme.border }]}>
            <Text style={[styles.infoLabel, { color: theme.muted }]}>Role</Text>
            <Tag color="primary">
              {(user?.role || 'staff').toUpperCase()}
            </Tag>
          </View>
          <Button
            style={styles.signOutBtn}
            icon={<Ionicons name="log-out-outline" size={16} color={theme.text} />}
            onPress={handleSignOut}
          >
            Sign Out
          </Button>
        </Card>

        {/* Local DB Card */}
        <Card
          title={
            <View style={styles.cardTitleRow}>
              <Ionicons name="server-outline" size={16} color={theme.text} />
              <Text style={[styles.cardTitleText, { color: theme.text }]}>Local Database</Text>
            </View>
          }
          style={isWide ? styles.cardWide : undefined}
        >
          <View style={[styles.infoRow, { borderColor: theme.border }]}>
            <Text style={[styles.infoLabel, { color: theme.muted }]}>
              Storage Engine
            </Text>
            <Text style={[styles.infoValue, { color: theme.text }]} numberOfLines={1}>
              {Platform.OS === 'web' ? 'Web localStorage' : 'SQLite (expo-sqlite)'}
            </Text>
          </View>
          <View style={styles.statsStrip}>
            <View
              style={[
                styles.statBox,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.statNum, { color: theme.primary }]}>
                {dbStats.customerCount}
              </Text>
              <Text style={[styles.statLbl, { color: theme.muted }]}>Customers</Text>
            </View>
            <View
              style={[
                styles.statBox,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.statNum, { color: theme.primary }]}>
                {dbStats.itemCount}
              </Text>
              <Text style={[styles.statLbl, { color: theme.muted }]}>Products</Text>
            </View>
            <View
              style={[
                styles.statBox,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.statNum, { color: theme.primary }]}>
                {dbStats.totalBills}
              </Text>
              <Text style={[styles.statLbl, { color: theme.muted }]}>Bills</Text>
            </View>
          </View>
        </Card>

        {/* Firebase Cloud Sync Card */}
        <Card
          title={
            <View style={styles.cardTitleRow}>
              <Ionicons name="cloud-upload-outline" size={16} color={theme.text} />
              <Text style={[styles.cardTitleText, { color: theme.text }]}>Cloud Sync</Text>
            </View>
          }
          extra={
            <Tag color={firebaseReady ? 'success' : 'warning'}>
              {firebaseReady ? 'Configured' : 'Not Configured'}
            </Tag>
          }
          style={isWide ? styles.cardWide : undefined}
        >
          <View style={[styles.infoRow, { borderColor: theme.border }]}>
            <Text style={[styles.infoLabel, { color: theme.muted }]}>Last Sync</Text>
            <Text style={[styles.infoValue, { color: theme.text }]} numberOfLines={1}>
              {lastSync ?? 'Loading...'}
            </Text>
          </View>
          <Button
            type="primary"
            loading={syncing}
            icon={<Ionicons name="refresh-outline" size={16} color="#ffffff" />}
            style={styles.primaryBtn}
            onPress={handleSync}
          >
            {syncing ? 'Syncing...' : 'Sync Now'}
          </Button>
        </Card>

        {/* Backup & Maintenance Card */}
        <Card
          title={
            <View style={styles.cardTitleRow}>
              <Ionicons name="cube-outline" size={16} color={theme.text} />
              <Text style={[styles.cardTitleText, { color: theme.text }]}>Backup & Data</Text>
            </View>
          }
          style={isWide ? styles.cardWide : undefined}
        >
          <View style={styles.actionGroup}>
            <Button
              type="primary"
              loading={exporting}
              icon={<Ionicons name="download-outline" size={16} color="#ffffff" />}
              onPress={handleExportCsv}
            >
              {exporting ? 'Exporting...' : 'Export CSV'}
            </Button>
            <Button
              type="danger"
              loading={resetting}
              icon={<Ionicons name="trash-outline" size={16} color="#ffffff" />}
              onPress={handleResetDb}
            >
              {resetting ? 'Resetting...' : 'Reset Data'}
            </Button>
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },
  scrollContent: { padding: 16, paddingBottom: 32 },
  scrollContentNarrow: { paddingTop: 10, paddingHorizontal: 12 },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  topBarNarrow: {
    justifyContent: 'flex-end',
    marginBottom: 10,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#1e293b', flexShrink: 1 },

  grid: { gap: 14 },
  gridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
  },
  cardWide: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 320,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitleText: {
    fontSize: 15,
    fontWeight: '700',
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
  },
  infoLabel: { fontSize: 13, color: '#64748b', flexShrink: 0 },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
    flexShrink: 1,
    textAlign: 'right',
  },

  statsStrip: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statNum: { fontSize: 18, fontWeight: '600', color: '#2e7d32' },
  statLbl: { fontSize: 11, color: '#64748b', marginTop: 2 },

  helperNote: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 8,
    marginBottom: 12,
    lineHeight: 18,
  },

  primaryBtn: { marginTop: 12 },
  actionGroup: { gap: 8 },
  signOutBtn: { marginTop: 14 },
});
