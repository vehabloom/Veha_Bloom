import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { listBills, updateBillStatus, deleteBill } from '../db';
import { deleteBillRemote } from '../services/sync';
import { money, formatDateTime } from '../utils';
import { confirmAction } from '../services/platform';
import { useApp } from '../context/AppContext';
import OnlineBadge from '../components/OnlineBadge';
import { Button, Card, Empty, Input, Segmented, Tag, message } from '../components/antd';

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

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'pending', label: 'Pending' },
];

export default function BillHistoryScreen({ navigation }) {
  const { refreshTick, triggerRefresh, theme: rawTheme } = useApp();
  const theme = rawTheme || DEFAULT_THEME;
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const isCompactRow = width < 480;

  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const filters = statusFilter === 'all' ? {} : { status: statusFilter };
      const rows = await listBills(search, filters);
      setBills(rows || []);
    } catch (err) {
      message.error(err?.message || 'Failed to load bills');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    load();
    if (navigation && typeof navigation.addListener === 'function') {
      return navigation.addListener('focus', load);
    }
    return undefined;
  }, [navigation, load, refreshTick]);

  async function handleMarkPaid(bill) {
    try {
      await updateBillStatus(bill.id, 'paid');
      if (triggerRefresh) triggerRefresh();
      await load();
      message.success('Bill marked as paid');
    } catch (err) {
      message.error(err?.message || 'Could not update bill status');
    }
  }

  async function handleDelete(bill) {
    const ok = await confirmAction(
      'Delete Bill',
      `Delete ${bill.bill_no || 'this bill'} for ${bill.customer_name || 'Walk-in'} (${money(bill.total)})?`
    );
    if (!ok) return;
    try {
      await deleteBill(bill.id);
      await deleteBillRemote(bill.id);
      if (triggerRefresh) triggerRefresh();
      await load();
      message.success('Bill deleted');
    } catch (err) {
      message.error(err?.message || 'Could not delete bill');
    }
  }

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: theme.bg },
        !isWide && styles.screenNarrow,
      ]}
    >
      {/* Header */}
      {isWide ? (
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>Order History</Text>
          <OnlineBadge />
        </View>
      ) : null}

      {/* Search & Status Filter Pills */}
      <View style={[styles.controlsRow, isWide && styles.controlsRowWide]}>
        <Input
          style={
            isWide
              ? { flex: 1, width: undefined, minWidth: 0 }
              : { marginBottom: 10 }
          }
          placeholder="Search bills..."
          prefix={<Ionicons name="search-outline" size={16} color={theme.muted} />}
          value={search}
          onChangeText={setSearch}
        />
        <Segmented
          options={STATUS_FILTERS.map((f) => ({ label: f.label, value: f.key }))}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </View>

      {/* Bills List */}
      <FlatList
        data={bills}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const isPending = item.status === 'pending' || item.status === 'draft';
          return (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => navigation.navigate('BillDetail', { billId: item.id })}
            >
              <Card
                style={styles.cardWrap}
                bodyStyle={[styles.card, isCompactRow && styles.cardCompact]}
              >
                <View style={styles.cardMain}>
                  <View style={styles.cardTopRow}>
                    <Text
                      style={[styles.customerName, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {item.customer_name || 'Walk-in'}
                    </Text>
                    <Tag color={isPending ? 'warning' : 'success'}>
                      {isPending ? 'PENDING' : 'PAID'}
                    </Tag>
                  </View>

                  <Text
                    style={[styles.metaTxt, { color: theme.muted }]}
                    numberOfLines={1}
                  >
                    {item.bill_no || item.id} • {formatDateTime(item.created_at)}
                  </Text>
                  {item.payment_type ? (
                    <Text
                      style={[styles.metaSub, { color: theme.muted }]}
                      numberOfLines={1}
                    >
                      {item.payment_type}
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.cardRight,
                    isCompactRow && styles.cardRightCompact,
                  ]}
                >
                  <Text style={[styles.amount, { color: theme.primary }]}>
                    {money(item.total)}
                  </Text>
                  <View style={styles.rowActions}>
                    {isPending ? (
                      <Button
                        type="primary"
                        size="small"
                        icon={<Ionicons name="checkmark-circle-outline" size={14} color="#ffffff" />}
                        onPress={() => handleMarkPaid(item)}
                      >
                        Mark Paid
                      </Button>
                    ) : null}
                    <Button
                      type="danger"
                      size="small"
                      icon={<Ionicons name="trash-outline" size={14} color="#ffffff" />}
                      onPress={() => handleDelete(item)}
                    >
                      Delete
                    </Button>
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <Empty
            description={loading ? 'Loading...' : 'No bills found'}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F5', padding: 16 },
  screenNarrow: { paddingTop: 10, paddingHorizontal: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#1A241A' },

  controlsRow: { marginBottom: 12 },
  controlsRowWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  search: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0DBD0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1A241A',
    marginBottom: 10,
  },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0DBD0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  filterPillActive: { backgroundColor: '#1B5E20', borderColor: '#1B5E20' },
  filterPillTxt: { fontSize: 13, fontWeight: '600', color: '#334233' },
  filterPillTxtActive: { color: '#FFFFFF' },

  listContent: { paddingBottom: 24 },
  cardWrap: {
    marginBottom: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    gap: 12,
  },
  cardCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 10,
  },
  cardMain: { flex: 1, minWidth: 0 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  customerName: { fontSize: 15, fontWeight: '600', color: '#1A241A', flexShrink: 1 },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  statusPaid: { backgroundColor: '#E8F5E9' },
  statusPending: { backgroundColor: '#FFF3E0' },
  statusTxt: { fontSize: 10, fontWeight: '600' },
  statusTxtPaid: { color: '#1B5E20' },
  statusTxtPending: { color: '#E65100' },

  metaTxt: { fontSize: 12, color: '#5A6B5A', marginTop: 4 },
  metaSub: { fontSize: 11, color: '#8A998A', marginTop: 2, textTransform: 'capitalize' },

  cardRight: { alignItems: 'flex-end', flexShrink: 0, gap: 8 },
  cardRightCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  amount: { fontSize: 16, fontWeight: '600', color: '#1B5E20' },
  rowActions: { flexDirection: 'row', gap: 8 },
  markPaidBtn: {
    backgroundColor: '#E8F5E9',
    borderWidth: 1,
    borderColor: '#C8E6C9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  markPaidTxt: { fontSize: 12, fontWeight: '600', color: '#1B5E20' },
  deleteBtn: {
    backgroundColor: '#FFEBEE',
    borderWidth: 1,
    borderColor: '#FFCDD2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  deleteTxt: { fontSize: 12, fontWeight: '600', color: '#C62828' },
  emptyTxt: { textAlign: 'center', color: '#8A998A', marginTop: 32, fontSize: 14 },
});
