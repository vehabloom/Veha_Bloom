import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getBillWithItems, updateBillStatus } from '../db';
import { money, formatDateTime } from '../utils';
import { useApp } from '../context/AppContext';
import { Button, Card, Empty, Tag, message } from '../components/antd';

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

export default function BillDetailScreen({ navigation, route }) {
  const { refreshTick, triggerRefresh, theme: rawTheme } = useApp();
  const theme = rawTheme || DEFAULT_THEME;
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const billId = route?.params?.billId ?? route?.params?.id ?? null;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    if (!billId) {
      setLoading(false);
      return;
    }
    try {
      const res = await getBillWithItems(billId);
      setData(res);
    } catch (err) {
      message.error(err?.message || 'Failed to load bill details');
    } finally {
      setLoading(false);
    }
  }, [billId]);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  async function handleMarkPaid() {
    if (!data?.bill || updating) return;
    setUpdating(true);
    try {
      await updateBillStatus(data.bill.id, 'paid');
      if (triggerRefresh) triggerRefresh();
      await load();
      message.success('Bill marked as paid');
    } catch (err) {
      message.error(err?.message || 'Could not update bill status');
    } finally {
      setUpdating(false);
    }
  }

  function handleBack() {
    if (navigation && typeof navigation.goBack === 'function') {
      navigation.goBack();
    } else if (navigation && typeof navigation.navigate === 'function') {
      navigation.navigate('History');
    }
  }

  if (loading) {
    return (
      <View style={[styles.centerBox, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!data || !data.bill) {
    return (
      <View
        style={[
          styles.screen,
          { backgroundColor: theme.bg, padding: 16 },
          !isWide && styles.containerNarrow,
        ]}
      >
        <View style={[styles.topBar, !isWide && styles.topBarNarrow]}>
          <Button
            size="small"
            icon={<Ionicons name="arrow-back" size={14} color={theme.text} />}
            onPress={handleBack}
          >
            Back
          </Button>
          {isWide ? (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Bill Details</Text>
              <View style={{ width: 64 }} />
            </>
          ) : null}
        </View>
        <View style={styles.centerBox}>
          <Empty description="Bill not found" />
        </View>
      </View>
    );
  }

  const { bill, items = [] } = data;
  const isPending = bill.status === 'pending' || bill.status === 'draft';

  let splitDetails = null;
  if (bill.split_details) {
    if (typeof bill.split_details === 'string') {
      try {
        splitDetails = JSON.parse(bill.split_details);
      } catch {
        splitDetails = null;
      }
    } else if (typeof bill.split_details === 'object') {
      splitDetails = bill.split_details;
    }
  }

  const qtyColWidth = isWide ? 48 : 36;
  const rateColWidth = isWide ? 80 : 64;
  const amtColWidth = isWide ? 88 : 72;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.bg }]}
      contentContainerStyle={[styles.container, !isWide && styles.containerNarrow]}
    >
      <View style={[styles.inner, isWide && styles.innerWide]}>
        {/* Top Bar */}
        <View style={[styles.topBar, !isWide && styles.topBarNarrow]}>
          <Button
            size="small"
            icon={<Ionicons name="arrow-back" size={14} color={theme.text} />}
            onPress={handleBack}
          >
            Back
          </Button>
          {isWide ? (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Bill Details</Text>
              <View style={{ width: 64 }} />
            </>
          ) : null}
        </View>

        {/* Bill Summary Card */}
        <Card style={styles.card}>
          <View style={[styles.cardHeader, { borderColor: theme.border }]}>
            <View style={styles.cardHeaderLeft}>
              <Text
                style={[styles.billNo, { color: theme.text }]}
                numberOfLines={1}
              >
                {bill.bill_no || bill.id}
              </Text>
              <Text style={[styles.dateTxt, { color: theme.muted }]}>
                {formatDateTime(bill.created_at)}
              </Text>
            </View>
            <Tag color={isPending ? 'warning' : 'success'}>
              {isPending ? 'PENDING' : 'PAID'}
            </Tag>
          </View>

          <View style={styles.metaGrid}>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: theme.muted }]}>Customer</Text>
              <Text style={[styles.metaVal, { color: theme.text }]}>
                {bill.customer_name || 'Walk-in'}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: theme.muted }]}>Payment</Text>
              <Text style={[styles.metaVal, { color: theme.text }]}>
                {bill.payment_type || 'Cash'}
              </Text>
              {splitDetails ? (
                <Text style={[styles.splitBreakdownTxt, { color: theme.muted }]}>
                  {`Cash: ${money(splitDetails.cash || 0)} • UPI: ${money(splitDetails.upi || 0)} • Card: ${money(splitDetails.card || 0)}`}
                </Text>
              ) : null}
            </View>
            {Number(bill.cash_given) > 0 ? (
              <View style={styles.metaItem}>
                <Text style={[styles.metaLabel, { color: theme.muted }]}>
                  Cash / Change
                </Text>
                <Text style={[styles.metaVal, { color: theme.text }]}>
                  {money(bill.cash_given)} / {money(bill.change_given)}
                </Text>
              </View>
            ) : null}
          </View>
        </Card>

        {/* Itemized Rows */}
        <Card title={`Items (${items.length})`} style={styles.card}>
          <View style={[styles.tableHeader, { borderColor: theme.border }]}>
            <Text
              style={[
                styles.th,
                { flex: 1, minWidth: 0, paddingRight: 8, color: theme.muted },
              ]}
            >
              Item
            </Text>
            <Text
              style={[
                styles.th,
                { width: qtyColWidth, textAlign: 'center', color: theme.muted },
              ]}
            >
              Qty
            </Text>
            <Text
              style={[
                styles.th,
                { width: rateColWidth, textAlign: 'right', color: theme.muted },
              ]}
            >
              Rate
            </Text>
            <Text
              style={[
                styles.th,
                { width: amtColWidth, textAlign: 'right', color: theme.muted },
              ]}
            >
              Amount
            </Text>
          </View>

          {items.map((it) => {
            const lineAmt = (Number(it.qty) || 0) * (Number(it.price) || 0);
            return (
              <View key={it.id} style={[styles.tableRow, { borderColor: theme.border }]}>
                <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                  <Text style={[styles.itemName, { color: theme.text }]}>{it.name}</Text>
                  {it.gst && it.gst !== '0%' ? (
                    <Text style={[styles.itemGst, { color: theme.muted }]}>
                      GST {it.gst}
                      {Number(it.gst_amount) > 0
                        ? ` (${money(it.gst_amount)})`
                        : ''}
                    </Text>
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.td,
                    { width: qtyColWidth, textAlign: 'center', color: theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {it.qty}
                </Text>
                <Text
                  style={[
                    styles.td,
                    { width: rateColWidth, textAlign: 'right', color: theme.text },
                  ]}
                  numberOfLines={1}
                >
                  {money(it.price)}
                </Text>
                <Text
                  style={[
                    styles.td,
                    {
                      width: amtColWidth,
                      textAlign: 'right',
                      fontWeight: '600',
                      color: theme.text,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {money(lineAmt)}
                </Text>
              </View>
            );
          })}

          {/* Totals Breakdown */}
          <View style={[styles.totalsBox, { borderColor: theme.border }]}>
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: theme.muted }]}>Subtotal</Text>
              <Text style={[styles.totalVal, { color: theme.text }]}>
                {money(bill.subtotal)}
              </Text>
            </View>
            {Number(bill.discount) > 0 ? (
              <View style={styles.totalRow}>
                <Text style={[styles.totalLabel, { color: theme.muted }]}>Discount</Text>
                <Text style={[styles.totalVal, { color: '#C62828' }]}>
                  − {money(bill.discount)}
                </Text>
              </View>
            ) : null}
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: theme.muted }]}>GST</Text>
              <Text style={[styles.totalVal, { color: theme.text }]}>
                {money(bill.gst_total)}
              </Text>
            </View>
            <View style={[styles.totalRow, styles.grandTotalRow, { borderColor: theme.border }]}>
              <Text style={[styles.grandTotalLabel, { color: theme.text }]}>Total</Text>
              <Text style={[styles.grandTotalVal, { color: theme.primary }]}>
                {money(bill.total)}
              </Text>
            </View>
          </View>
        </Card>

        {/* Mark Paid Action */}
        {isPending ? (
          <Button
            type="primary"
            size="large"
            loading={updating}
            icon={<Ionicons name="checkmark-circle-outline" size={18} color="#ffffff" />}
            onPress={handleMarkPaid}
          >
            {updating ? 'Updating...' : 'Mark Paid'}
          </Button>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F5' },
  container: { padding: 16, paddingBottom: 32, alignItems: 'center' },
  containerNarrow: { paddingTop: 10, paddingHorizontal: 12 },
  inner: { width: '100%' },
  innerWide: { maxWidth: 720 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTxt: { fontSize: 15, color: '#5A6B5A' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  topBarNarrow: {
    marginBottom: 10,
  },
  backBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0DBD0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  backBtnTxt: { fontSize: 14, fontWeight: '600', color: '#1A241A' },
  title: { fontSize: 20, fontWeight: '700', color: '#1A241A' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8E2',
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderColor: '#F0F3F0',
    paddingBottom: 12,
    marginBottom: 12,
    gap: 10,
  },
  cardHeaderLeft: {
    flex: 1,
    minWidth: 0,
  },
  billNo: { fontSize: 18, fontWeight: '700', color: '#1A241A' },
  dateTxt: { fontSize: 12, color: '#5A6B5A', marginTop: 2 },

  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  statusPaid: { backgroundColor: '#E8F5E9' },
  statusPending: { backgroundColor: '#FFF3E0' },
  statusTxt: { fontSize: 11, fontWeight: '600' },
  statusTxtPaid: { color: '#1B5E20' },
  statusTxtPending: { color: '#E65100' },

  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metaItem: { minWidth: 120, flex: 1 },
  metaLabel: { fontSize: 11, fontWeight: '600', color: '#8A998A' },
  metaVal: { fontSize: 14, fontWeight: '600', color: '#1A241A', marginTop: 2 },
  splitBreakdownTxt: { fontSize: 12, fontWeight: '500', marginTop: 3 },

  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1A241A', marginBottom: 10 },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderColor: '#E2E8E2',
  },
  th: { fontSize: 12, fontWeight: '600', color: '#5A6B5A' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#F0F3F0',
  },
  itemName: { fontSize: 14, fontWeight: '600', color: '#1A241A' },
  itemGst: { fontSize: 11, color: '#8A998A', marginTop: 2 },
  td: { fontSize: 13, color: '#1A241A' },

  totalsBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#E2E8E2',
    gap: 6,
  },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalLabel: { fontSize: 13, color: '#5A6B5A' },
  totalVal: { fontSize: 14, fontWeight: '600', color: '#1A241A' },
  grandTotalRow: {
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#E2E8E2',
  },
  grandTotalLabel: { fontSize: 16, fontWeight: '600', color: '#1A241A' },
  grandTotalVal: { fontSize: 18, fontWeight: '600', color: '#1B5E20' },

  markPaidBtn: {
    backgroundColor: '#2E7D32',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  markPaidTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});
