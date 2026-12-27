import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { listCustomers, upsertCustomer, deleteCustomer } from '../db';
import { initials, gstinPlaceholder, formatPhone } from '../utils';
import { confirmAction } from '../services/platform';
import OnlineBadge from '../components/OnlineBadge';
import { Button, Card, Empty, Input, Modal, Tag, message } from '../components/antd';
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

export default function CustomersScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const { refreshTick, triggerRefresh, theme: rawTheme } = useApp();
  const theme = rawTheme || DEFAULT_THEME;

  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const isWide = width >= 768;
  const numColumns = width >= 1100 ? 3 : isWide ? 2 : 1;
  const gridItemMaxWidth =
    numColumns === 3 ? '33.3333%' : numColumns === 2 ? '50%' : '100%';

  const load = useCallback(async (q = search) => {
    try {
      const data = await listCustomers(q);
      setCustomers(data);
    } catch (e) {
      message.error('Failed to load customers: ' + (e?.message || String(e)));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load(search);
  }, [search, refreshTick, load]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      load(search);
    });
    return unsub;
  }, [navigation, load, search]);

  function openAdd() {
    setEditing(null);
    setName('');
    setPhone('');
    setGstin('');
    setAddress('');
    setModalVisible(true);
  }

  function openEdit(c) {
    setEditing(c);
    setName(c.name || '');
    setPhone(c.phone || '');
    setGstin(c.gstin || '');
    setAddress(c.address || '');
    setModalVisible(true);
  }

  async function handleSave() {
    if (!name.trim()) {
      message.warning('Customer name is required');
      return;
    }
    const isEditing = Boolean(editing);
    setSaving(true);
    try {
      await upsertCustomer({
        id: editing ? editing.id : undefined,
        name: name.trim(),
        phone: phone.trim(),
        gstin: gstin.trim().toUpperCase(),
        address: address.trim(),
      });
      setModalVisible(false);
      message.success(isEditing ? 'Customer updated' : 'Customer added');
      await load(search);
      triggerRefresh();
    } catch (e) {
      message.error('Could not save customer: ' + (e?.message || String(e)));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c) {
    const ok = await confirmAction(
      'Delete Customer',
      `Are you sure you want to delete "${c.name}"?`
    );
    if (!ok) return;
    try {
      await deleteCustomer(c.id);
      if (modalVisible && editing?.id === c.id) {
        setModalVisible(false);
      }
      message.success('Customer deleted');
      await load(search);
      triggerRefresh();
    } catch (e) {
      message.error('Could not delete customer: ' + (e?.message || String(e)));
    }
  }

  function renderCustomer({ item }) {
    return (
      <View
        style={[
          styles.cardWrapper,
          numColumns > 1 && styles.cardWrapperGrid,
          numColumns > 1 && { maxWidth: gridItemMaxWidth },
        ]}
      >
        <TouchableOpacity
          onPress={() => openEdit(item)}
          activeOpacity={0.75}
        >
          <Card bodyStyle={styles.cardBody}>
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: theme.primaryLight, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.avatarText, { color: theme.primary }]}>
                  {initials(item.name)}
                </Text>
              </View>
              <View style={styles.cardTitleBlock}>
                <Text
                  style={[styles.cardName, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                {item.phone ? (
                  <View style={styles.badgeRow}>
                    <Tag color="#1d4ed8">
                      <View style={styles.tagInner}>
                        <Ionicons name="call-outline" size={12} color="#1d4ed8" />
                        <Text style={styles.phoneTagText}>
                          {formatPhone(item.phone) || item.phone}
                        </Text>
                      </View>
                    </Tag>
                  </View>
                ) : (
                  <Text style={[styles.noPhoneText, { color: theme.muted }]}>
                    No phone
                  </Text>
                )}
              </View>
              <TouchableOpacity
                style={styles.deleteIconBtn}
                onPress={() => handleDelete(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={16} color="#dc2626" />
              </TouchableOpacity>
            </View>

            <View style={styles.badgesContainer}>
              {item.gstin ? (
                <Tag color="warning">GSTIN: {item.gstin}</Tag>
              ) : null}
              {item.address ? (
                <Tag style={styles.addressTag}>
                  <View style={styles.addressTagInner}>
                    <Ionicons name="location-outline" size={12} color={theme.muted} />
                    <Text
                      style={[styles.addressBadgeText, { color: theme.muted }]}
                      numberOfLines={2}
                    >
                      {item.address}
                    </Text>
                  </View>
                </Tag>
              ) : null}
            </View>
          </Card>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, !isWide && styles.containerNarrow, { backgroundColor: theme.bg }]}>
      <View style={[styles.topBar, !isWide && styles.topBarNarrow]}>
        <View style={styles.titleRow}>
          {isWide ? (
            <Text style={[styles.title, { color: theme.text }]}>Customers</Text>
          ) : null}
          <Tag color="primary">{customers.length}</Tag>
        </View>
        <View style={styles.topActions}>
          <OnlineBadge />
          <Button
            type="primary"
            icon={<Ionicons name="person-add-outline" size={16} color="#ffffff" />}
            onPress={openAdd}
          >
            New
          </Button>
        </View>
      </View>

      <Input
        style={styles.searchBar}
        prefix={<Ionicons name="search-outline" size={16} color={theme.muted} />}
        placeholder="Search customers..."
        value={search}
        onChangeText={setSearch}
        suffix={
          search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn}>
              <Ionicons name="close" size={16} color={theme.muted} />
            </TouchableOpacity>
          ) : null
        }
      />

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          key={`customers-cols-${numColumns}`}
          data={customers}
          keyExtractor={(c) => c.id}
          numColumns={numColumns}
          renderItem={renderCustomer}
          contentContainerStyle={[
            styles.listContent,
            numColumns > 1 && styles.listContentGrid,
          ]}
          ListEmptyComponent={
            <Empty
              icon={<Ionicons name="people-outline" size={36} color={theme.muted} />}
              description="No customers"
            />
          }
        />
      )}

      <Modal
        open={modalVisible}
        title={editing ? 'Edit Customer' : 'New Customer'}
        onClose={() => setModalVisible(false)}
        width={480}
        footer={
          <View style={styles.modalFooterRow}>
            {editing ? (
              <Button
                type="danger"
                onPress={() => handleDelete(editing)}
                disabled={saving}
              >
                Delete
              </Button>
            ) : (
              <View />
            )}
            <View style={styles.modalRightBtns}>
              <Button
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                type="primary"
                loading={saving}
                onPress={handleSave}
              >
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </View>
          </View>
        }
      >
        <View style={styles.modalForm}>
          <Input
            label="Name *"
            placeholder="Full name"
            value={name}
            onChangeText={setName}
          />
          <Input
            label="Phone"
            placeholder="+91 98765 43210"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <Input
            label="GSTIN"
            placeholder={gstinPlaceholder()}
            value={gstin}
            onChangeText={setGstin}
            autoCapitalize="characters"
          />
          <Input
            label="Address"
            placeholder="Address"
            value={address}
            onChangeText={setAddress}
            multiline
            numberOfLines={3}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8', padding: 16 },
  containerNarrow: { paddingTop: 10, paddingHorizontal: 12 },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  topBarNarrow: {
    marginBottom: 8,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  title: { fontSize: 22, fontWeight: '700', color: '#1e293b', flexShrink: 1 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },

  searchBar: { marginBottom: 14 },
  clearBtn: { padding: 4 },
  clearBtnText: { color: '#64748b', fontSize: 15, fontWeight: '600' },

  listContent: { paddingBottom: 24 },
  listContentGrid: { marginHorizontal: -6 },
  cardWrapper: { flex: 1, marginBottom: 12 },
  cardWrapperGrid: { paddingHorizontal: 6 },
  cardBody: { padding: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e8f5e9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#c8e6c9',
    flexShrink: 0,
  },
  avatarText: { color: '#2e7d32', fontWeight: '600', fontSize: 16 },
  cardTitleBlock: { flex: 1, minWidth: 0 },
  cardName: { fontSize: 16, fontWeight: '600', color: '#1e293b', marginBottom: 3 },
  noPhoneText: { fontSize: 12, color: '#94a3b8' },
  deleteIconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    flexShrink: 0,
  },
  deleteIconText: { fontSize: 15 },

  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagInner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addressTag: { maxWidth: '100%' },
  addressTagInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    maxWidth: '100%',
  },
  phoneTagText: { color: '#1d4ed8', fontSize: 12, fontWeight: '500' },
  addressBadgeText: { color: '#475569', fontSize: 12, flexShrink: 1 },

  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  emptyTextWrap: { alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#334155', marginBottom: 4 },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center' },

  modalForm: { gap: 12 },
  modalFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  modalRightBtns: { flexDirection: 'row', gap: 8 },
});
