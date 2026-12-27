import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getDashboardStats, buildBackupCsv } from '../db';
import { money, formatRelative, initials } from '../utils';
import { exportCsvFile } from '../services/platform';
import { useApp } from '../context/AppContext';
import OnlineBadge from '../components/OnlineBadge';
import { Button, Card, Empty, Statistic, Tag, message } from '../components/antd';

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

const EMPTY_STATS = {
  todayRevenue: 0,
  todayBills: 0,
  totalRevenue: 0,
  totalBills: 0,
  pendingBills: 0,
  customerCount: 0,
  itemCount: 0,
  recentBills: [],
  recentCustomers: [],
};

export default function HomeScreen({ navigation }) {
  const { user, refreshTick, triggerRefresh, theme: rawTheme } = useApp();
  const theme = rawTheme || DEFAULT_THEME;
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const isLarge = width >= 1080;

  const [stats, setStats] = useState(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await getDashboardStats();
      setStats(data || EMPTY_STATS);
      return true;
    } catch (err) {
      message.error(err?.message || 'Failed to load dashboard');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (navigation && typeof navigation.addListener === 'function') {
      return navigation.addListener('focus', load);
    }
    return undefined;
  }, [navigation, load, refreshTick]);

  async function handleRefresh() {
    setLoading(true);
    const ok = await load();
    if (triggerRefresh) triggerRefresh();
    if (ok) {
      message.success('Dashboard refreshed');
    }
  }

  async function handleExportCsv() {
    if (exporting) return;
    setExporting(true);
    try {
      const csv = await buildBackupCsv();
      const stamp = new Date().toISOString().slice(0, 10);
      await exportCsvFile(`veha_backup_${stamp}.csv`, csv);
      message.success('Backup CSV exported');
    } catch (err) {
      message.error(err?.message || 'Could not export CSV');
    } finally {
      setExporting(false);
    }
  }

  const quickActions = [
    { label: 'New Bill', screen: 'NewBill', icon: 'receipt-outline', primary: true },
    { label: 'History', screen: 'History', icon: 'list-outline' },
    { label: 'Customers', screen: 'Customers', icon: 'people-outline' },
    { label: 'Items', screen: 'Items', icon: 'cube-outline' },
    { label: 'Settings', screen: 'Settings', icon: 'settings-outline' },
  ];

  const statCards = [
    {
      label: "Today's Revenue",
      value: money(stats.todayRevenue),
      sub: `Total ${money(stats.totalRevenue)}`,
      accent: '#1B5E20',
      bg: '#E8F5E9',
    },
    {
      label: 'Bills Today',
      value: String(stats.todayBills),
      sub: `${stats.totalBills} total`,
      accent: '#0D47A1',
      bg: '#E3F2FD',
    },
    {
      label: 'Customers',
      value: String(stats.customerCount),
      sub: 'Registered',
      accent: '#4A148C',
      bg: '#F3E5F5',
    },
    {
      label: 'Catalog Items',
      value: String(stats.itemCount),
      sub: 'Active items',
      accent: '#E65100',
      bg: '#FFF3E0',
    },
  ];

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.bg }]}
      contentContainerStyle={[styles.container, !isWide && styles.containerNarrow]}
    >
      {/* Header */}
      <View style={[styles.header, isWide ? styles.headerWide : styles.headerNarrow]}>
        <View style={[styles.headerLeft, styles.headerLeftWide]}>
          {isWide ? (
            <Text style={[styles.title, { color: theme.text }]}>Dashboard</Text>
          ) : null}
          {user?.name || user?.role ? (
            <View style={[styles.userMetaRow, !isWide && styles.userMetaRowNarrow]}>
              {user?.name ? (
                <Text
                  style={[styles.welcomeTxt, { color: theme.muted }]}
                  numberOfLines={1}
                >
                  {user.name}
                </Text>
              ) : null}
              {user?.role ? (
                <Tag color="primary">{String(user.role).toUpperCase()}</Tag>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.headerActions}>
          {isWide ? <OnlineBadge /> : null}
          <Button
            size="small"
            loading={loading}
            onPress={handleRefresh}
            icon={<Ionicons name="refresh-outline" size={14} color={theme.text} />}
          >
            Refresh
          </Button>
          <Button
            type="primary"
            size="small"
            loading={exporting}
            onPress={handleExportCsv}
            icon={<Ionicons name="download-outline" size={14} color="#ffffff" />}
          >
            {exporting ? 'Exporting...' : 'Export'}
          </Button>
        </View>
      </View>

      {/* Pending Bills Alert Banner */}
      {stats.pendingBills > 0 ? (
        <TouchableOpacity
          style={styles.alertBanner}
          onPress={() => navigation.navigate('History')}
          activeOpacity={0.8}
        >
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="time-outline" size={16} color="#E65100" />
              <Text style={styles.alertTitle}>
                {stats.pendingBills} Pending {stats.pendingBills === 1 ? 'Bill' : 'Bills'}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 12 }}>
            <Text style={styles.alertAction}>View</Text>
            <Ionicons name="arrow-forward" size={14} color="#E65100" />
          </View>
        </TouchableOpacity>
      ) : null}

      {/* 4 Stat Cards */}
      {loading && stats.totalBills === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={theme.primary} />
        </View>
      ) : null}

      <View style={styles.statsGrid}>
        {statCards.map((card) => (
          <View
            key={card.label}
            style={[
              styles.statCell,
              isLarge ? styles.statCellQuarter : styles.statCellHalf,
            ]}
          >
            <Card
              style={styles.statCard}
              bodyStyle={styles.statCardBody}
            >
              <Tag color={card.accent} style={styles.statTag}>
                {card.label}
              </Tag>
              <Statistic
                value={card.value}
                valueStyle={{ color: theme.text, fontSize: 22 }}
              />
              <Text style={[styles.statSub, { color: theme.muted }]} numberOfLines={1}>
                {card.sub}
              </Text>
            </Card>
          </View>
        ))}
      </View>

      {/* Quick Actions */}
      <Card title="Quick Actions" style={styles.sectionCard}>
        <View style={styles.actionsRow}>
          {quickActions.map((act) => (
            <Button
              key={act.screen}
              type={act.primary ? 'primary' : 'default'}
              icon={
                <Ionicons
                  name={act.icon}
                  size={16}
                  color={act.primary ? '#ffffff' : theme.text}
                />
              }
              style={isWide ? styles.actionBtnWide : undefined}
              onPress={() => navigation.navigate(act.screen)}
            >
              {act.label}
            </Button>
          ))}
        </View>
      </Card>

      {/* Recent Bills & Recent Customers */}
      <View style={[styles.columns, isWide && styles.columnsWide]}>
        {/* Recent Bills */}
        <Card
          title="Recent Bills"
          extra={
            <TouchableOpacity
              onPress={() => navigation.navigate('History')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text style={[styles.linkTxt, { color: theme.primary }]}>View All</Text>
              <Ionicons name="arrow-forward" size={13} color={theme.primary} />
            </TouchableOpacity>
          }
          style={[styles.sectionCard, isWide && styles.colLeft]}
        >
          {stats.recentBills.length === 0 ? (
            <Empty description="No bills yet" />
          ) : (
            stats.recentBills.map((b, idx) => {
              const isPending = b.status === 'pending' || b.status === 'draft';
              const isLast = idx === stats.recentBills.length - 1;
              return (
                <TouchableOpacity
                  key={b.id}
                  style={[
                    styles.listRow,
                    { borderColor: theme.border },
                    isLast && styles.listRowLast,
                  ]}
                  onPress={() => navigation.navigate('BillDetail', { billId: b.id })}
                >
                  <View style={styles.listRowContent}>
                    <View style={styles.rowTop}>
                      <Text
                        style={[styles.rowTitle, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {b.customer_name || 'Walk-in'}
                      </Text>
                      <Tag color={isPending ? 'warning' : 'success'}>
                        {isPending ? 'PENDING' : 'PAID'}
                      </Tag>
                    </View>
                    <Text
                      style={[styles.rowSub, { color: theme.muted }]}
                      numberOfLines={1}
                    >
                      {b.bill_no || b.id} • {formatRelative(b.created_at)}
                    </Text>
                  </View>
                  <Text style={[styles.rowAmount, { color: theme.primary }]}>
                    {money(b.total)}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </Card>

        {/* Recent Customers */}
        <Card
          title="Recent Customers"
          extra={
            <TouchableOpacity
              onPress={() => navigation.navigate('Customers')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text style={[styles.linkTxt, { color: theme.primary }]}>View All</Text>
              <Ionicons name="arrow-forward" size={13} color={theme.primary} />
            </TouchableOpacity>
          }
          style={[styles.sectionCard, isWide && styles.colRight]}
        >
          {stats.recentCustomers.length === 0 ? (
            <Empty description="No customers yet" />
          ) : (
            stats.recentCustomers.map((c, idx) => {
              const isLast = idx === stats.recentCustomers.length - 1;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[
                    styles.listRow,
                    { borderColor: theme.border },
                    isLast && styles.listRowLast,
                  ]}
                  onPress={() => navigation.navigate('Customers')}
                >
                  <View
                    style={[
                      styles.avatar,
                      { backgroundColor: theme.primaryLight, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.avatarTxt, { color: theme.primary }]}>
                      {initials(c.name)}
                    </Text>
                  </View>
                  <View style={styles.listRowContent}>
                    <Text
                      style={[styles.rowTitle, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {c.name}
                    </Text>
                    <Text
                      style={[styles.rowSub, { color: theme.muted }]}
                      numberOfLines={1}
                    >
                      {c.phone || c.address || 'No contact'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F5' },
  container: { padding: 16, paddingBottom: 32 },
  containerNarrow: { paddingTop: 10, paddingHorizontal: 12 },
  header: {
    flexDirection: 'column',
    gap: 12,
    marginBottom: 16,
  },
  headerNarrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  headerWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {},
  headerLeftWide: { flex: 1, minWidth: 0 },
  title: { fontSize: 24, fontWeight: '700', color: '#1A241A' },
  userMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  userMetaRowNarrow: { marginTop: 0 },
  welcomeTxt: { fontSize: 13, color: '#5A6B5A', fontWeight: '500', flexShrink: 1 },
  roleBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  roleTxt: { fontSize: 11, fontWeight: '600', color: '#1B5E20' },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    flexShrink: 0,
    gap: 8,
  },
  headerBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0DBD0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  headerBtnTxt: { fontSize: 13, fontWeight: '600', color: '#1A241A' },
  exportBtn: {
    backgroundColor: '#1B5E20',
    borderColor: '#1B5E20',
  },
  exportBtnTxt: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },

  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  alertTitle: { fontSize: 15, fontWeight: '700', color: '#E65100' },
  alertSub: { fontSize: 12, color: '#8D6E63', marginTop: 2 },
  alertAction: { fontSize: 14, fontWeight: '600', color: '#E65100' },

  loadingBox: { paddingVertical: 12, alignItems: 'center' },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
    marginBottom: 4,
  },
  statCell: {
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  statCellHalf: { width: '50%' },
  statCellQuarter: { width: '25%' },
  statCard: {
    flex: 1,
  },
  statCardBody: {
    padding: 14,
  },
  statTag: { marginBottom: 8 },
  statSub: { fontSize: 12, color: '#5A6B5A', marginTop: 4 },

  sectionCard: {
    marginBottom: 16,
  },
  linkTxt: { fontSize: 13, fontWeight: '600', color: '#2E7D32' },

  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F7F5',
    borderWidth: 1,
    borderColor: '#D8E2D8',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnWide: { minWidth: 130 },
  actionBtnPrimary: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  actionEmoji: { fontSize: 16 },
  actionTxt: { fontSize: 14, fontWeight: '600', color: '#1A241A' },
  actionTxtPrimary: { color: '#FFFFFF' },

  columns: { flexDirection: 'column' },
  columnsWide: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  colLeft: { flex: 1.3, minWidth: 0 },
  colRight: { flex: 1, minWidth: 0 },

  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#F0F3F0',
    gap: 10,
  },
  listRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  listRowContent: {
    flex: 1,
    minWidth: 0,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: '#1A241A', flexShrink: 1 },
  rowSub: { fontSize: 12, color: '#5A6B5A', marginTop: 2 },
  rowAmount: { fontSize: 15, fontWeight: '600', color: '#1B5E20', flexShrink: 0 },

  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  statusPaid: { backgroundColor: '#E8F5E9' },
  statusPending: { backgroundColor: '#FFF3E0' },
  statusTxt: { fontSize: 10, fontWeight: '600' },
  statusTxtPaid: { color: '#1B5E20' },
  statusTxtPending: { color: '#E65100' },

  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  avatarTxt: { fontSize: 13, fontWeight: '600', color: '#1B5E20' },
  emptyTxt: { fontSize: 13, color: '#8A998A', paddingVertical: 12, textAlign: 'center' },
});
