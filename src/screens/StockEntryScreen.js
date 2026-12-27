import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addStockEntry, listItems, listStockEntries } from '../db';
import { useApp } from '../context/AppContext';
import { formatDateTime } from '../utils';
import { getCategoryIcon, getItemImageUrl } from '../utils/itemEmojis';
import {
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Segmented,
  Statistic,
  Tag,
  message,
} from '../components/antd';

const FILTER_OPTIONS = ['All', 'Nursery', 'Fancy', 'Low Stock'];
const VIEW_OPTIONS = ['Stock List', 'Entry History'];
const ENTRY_TYPE_OPTIONS = [
  { label: 'Stock In', value: 'in' },
  { label: 'Stock Out', value: 'out' },
  { label: 'Set Stock', value: 'adjust' },
];

export default function StockEntryScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const { theme, refreshTick, triggerRefresh } = useApp();

  const [items, setItems] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [viewMode, setViewMode] = useState('Stock List');
  const [failedImages, setFailedImages] = useState({});

  // Update Stock modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [entryType, setEntryType] = useState('in');
  const [qtyText, setQtyText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);

  const isWide = width >= 900;
  const isNarrow = width < 768;
  const isCompactStats = width < 480;
  const isCompactRow = width < 440;
  const numColumns = width >= 1100 ? 2 : 1;

  const loadData = useCallback(async () => {
    try {
      const [itemList, entryList] = await Promise.all([
        listItems(''),
        listStockEntries(50),
      ]);
      setItems(Array.isArray(itemList) ? itemList : []);
      setEntries(Array.isArray(entryList) ? entryList : []);
    } catch (e) {
      message.error('Failed to load stock data: ' + (e?.message || String(e)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      loadData();
    });
    return unsub;
  }, [navigation, loadData]);

  const stats = useMemo(() => {
    let lowStock = 0;
    let outOfStock = 0;
    for (const it of items) {
      const stock = Number(it.stock ?? 25);
      const minStock = Number(it.min_stock ?? 5);
      if (stock <= 0) {
        outOfStock += 1;
      } else if (stock <= minStock) {
        lowStock += 1;
      }
    }
    return {
      total: items.length,
      lowStock,
      outOfStock,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      const stock = Number(it.stock ?? 25);
      const minStock = Number(it.min_stock ?? 5);
      const seg = it.segment || 'Nursery';

      if (segmentFilter === 'Nursery' && seg !== 'Nursery') return false;
      if (segmentFilter === 'Fancy' && seg !== 'Fancy') return false;
      if (segmentFilter === 'Low Stock' && stock > minStock) return false;

      if (!q) return true;
      return (
        (it.name || '').toLowerCase().includes(q) ||
        (it.category || '').toLowerCase().includes(q) ||
        seg.toLowerCase().includes(q)
      );
    });
  }, [items, search, segmentFilter]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (en) =>
        (en.item_name || '').toLowerCase().includes(q) ||
        (en.note || '').toLowerCase().includes(q) ||
        (en.type || '').toLowerCase().includes(q)
    );
  }, [entries, search]);

  function openUpdateModal(item) {
    setSelectedItem(item);
    setEntryType('in');
    setQtyText('');
    setNoteText('');
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setSelectedItem(null);
  }

  const currentStock = Number(selectedItem?.stock ?? 25);
  const parsedQty = Number(qtyText);
  const validQty = qtyText.trim() !== '' && Number.isFinite(parsedQty) && parsedQty >= 0;

  const previewNewStock = useMemo(() => {
    const q = Number.isFinite(parsedQty) && parsedQty >= 0 ? Math.floor(parsedQty) : 0;
    if (entryType === 'in') return currentStock + q;
    if (entryType === 'out') return Math.max(0, currentStock - q);
    return Math.max(0, q);
  }, [currentStock, entryType, parsedQty]);

  async function handleSaveStock() {
    if (!selectedItem) return;
    const qty = Math.floor(Number(qtyText));
    if (qtyText.trim() === '' || !Number.isFinite(qty) || qty < 0) {
      message.warning('Enter a valid non-negative quantity');
      return;
    }
    if ((entryType === 'in' || entryType === 'out') && qty <= 0) {
      message.warning('Quantity must be greater than 0');
      return;
    }

    setSaving(true);
    try {
      await addStockEntry({
        item_id: selectedItem.id,
        type: entryType,
        qty,
        note: noteText.trim(),
      });
      message.success('Stock updated');
      setModalOpen(false);
      setSelectedItem(null);
      triggerRefresh();
      await loadData();
    } catch (e) {
      message.error('Failed to update stock: ' + (e?.message || String(e)));
    } finally {
      setSaving(false);
    }
  }

  function renderStockTag(item) {
    const stock = Number(item.stock ?? 25);
    const minStock = Number(item.min_stock ?? 5);
    const unit = item.unit || 'each';

    if (stock <= 0) {
      return <Tag color="error">Out of Stock (0)</Tag>;
    }
    if (stock <= minStock) {
      return (
        <Tag color="warning">
          {stock} {unit} (Low)
        </Tag>
      );
    }
    return (
      <Tag color="success">
        {stock} {unit}
      </Tag>
    );
  }

  function renderProductCard({ item }) {
    const imgUrl = getItemImageUrl(item);
    const imgFailed = failedImages[item.id];
    const catIcon = getCategoryIcon(item.category);
    const seg = item.segment || 'Nursery';

    return (
      <View style={[styles.gridItem, numColumns > 1 && styles.gridItemHalf]}>
        <Card style={styles.itemCard} bodyStyle={styles.itemCardBody}>
          <View style={[styles.itemRow, isCompactRow && styles.itemRowCompact]}>
            <View style={styles.itemMain}>
              {imgUrl && !imgFailed ? (
                <Image
                  source={{ uri: imgUrl }}
                  style={[styles.thumb, { borderColor: theme.border, backgroundColor: theme.bg }]}
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                  }
                />
              ) : (
                <View
                  style={[
                    styles.thumbFallback,
                    { borderColor: theme.border, backgroundColor: theme.bg },
                  ]}
                >
                  <Ionicons name={catIcon.name} size={24} color={catIcon.color} />
                </View>
              )}

              <View style={styles.itemMeta}>
                <Text
                  style={[styles.itemName, { color: theme.text, fontFamily: theme.fontFamily }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>

                <View style={styles.tagRow}>
                  {item.category ? <Tag>{item.category}</Tag> : null}
                  <Tag color={seg === 'Fancy' ? 'primary' : 'success'}>{seg}</Tag>
                  {renderStockTag(item)}
                </View>
              </View>
            </View>

            <Button
              type="primary"
              size="small"
              style={isCompactRow ? styles.updateBtnCompact : styles.updateBtn}
              icon={<Ionicons name="add-circle-outline" size={15} color="#ffffff" />}
              onPress={() => openUpdateModal(item)}
            >
              Update
            </Button>
          </View>
        </Card>
      </View>
    );
  }

  function renderEntryRow({ item: entry }) {
    const isIn = entry.type === 'in';
    const isOut = entry.type === 'out';
    const badgeColor = isIn ? 'success' : isOut ? 'error' : 'warning';
    const badgeLabel = isIn
      ? `+${entry.qty} IN`
      : isOut
      ? `-${entry.qty} OUT`
      : `=${entry.qty} SET`;

    return (
      <Card style={styles.entryCard} bodyStyle={styles.entryCardBody}>
        <View style={styles.entryTopRow}>
          <View style={styles.entryTitleWrap}>
            <Text
              style={[styles.entryItemName, { color: theme.text, fontFamily: theme.fontFamily }]}
              numberOfLines={1}
            >
              {entry.item_name || 'Unknown Item'}
            </Text>
            <Tag color={badgeColor}>{badgeLabel}</Tag>
          </View>

          <Text style={[styles.entryDate, { color: theme.muted, fontFamily: theme.fontFamily }]}>
            {formatDateTime(entry.created_at)}
          </Text>
        </View>

        <View style={styles.entryBottomRow}>
          <View style={styles.stockDelta}>
            <Ionicons name="swap-horizontal-outline" size={14} color={theme.muted} />
            <Text style={[styles.deltaText, { color: theme.text, fontFamily: theme.fontFamily }]}>
              {entry.prev_stock} → {entry.new_stock}
            </Text>
          </View>

          {entry.note ? (
            <Text
              style={[styles.entryNote, { color: theme.muted, fontFamily: theme.fontFamily }]}
              numberOfLines={1}
            >
              {entry.note}
            </Text>
          ) : null}
        </View>
      </Card>
    );
  }

  return (
    <View style={[styles.container, isNarrow && styles.containerNarrow, { backgroundColor: theme.bg }]}>
      {/* Summary Row */}
      <View style={[styles.statsRow, isCompactStats && styles.statsRowColumn]}>
        <Card
          style={[styles.statCard, isCompactStats && styles.statCardFull]}
          bodyStyle={styles.statCardBody}
        >
          <Statistic
            title="Products"
            value={stats.total}
            prefix={<Ionicons name="cube-outline" size={18} color={theme.primary} />}
          />
        </Card>
        <Card
          style={[styles.statCard, isCompactStats && styles.statCardFull]}
          bodyStyle={styles.statCardBody}
        >
          <Statistic
            title="Low Stock"
            value={stats.lowStock}
            valueStyle={{ color: stats.lowStock > 0 ? '#d97706' : theme.text }}
            prefix={<Ionicons name="alert-circle-outline" size={18} color="#d97706" />}
          />
        </Card>
        <Card
          style={[styles.statCard, isCompactStats && styles.statCardFull]}
          bodyStyle={styles.statCardBody}
        >
          <Statistic
            title="Out of Stock"
            value={stats.outOfStock}
            valueStyle={{ color: stats.outOfStock > 0 ? '#dc2626' : theme.text }}
            prefix={<Ionicons name="close-circle-outline" size={18} color="#dc2626" />}
          />
        </Card>
      </View>

      {/* Filter Bar */}
      <Card style={styles.filterCard} bodyStyle={styles.filterBody}>
        <View style={[styles.filterTop, isWide && styles.filterTopWide]}>
          <View style={isWide ? styles.searchWrapWide : styles.searchWrap}>
            <Input
              value={search}
              onChangeText={setSearch}
              placeholder={
                viewMode === 'Stock List'
                  ? 'Search products...'
                  : 'Search history...'
              }
              prefix={<Ionicons name="search-outline" size={16} color={theme.muted} />}
              compact
            />
          </View>

          <Segmented
            options={VIEW_OPTIONS}
            value={viewMode}
            onChange={setViewMode}
            block={!isWide}
          />
        </View>

        {viewMode === 'Stock List' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.segmentFilterRow}
          >
            <Segmented
              options={FILTER_OPTIONS}
              value={segmentFilter}
              onChange={setSegmentFilter}
            />
          </ScrollView>
        ) : null}
      </Card>

      {/* Main Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : viewMode === 'Stock List' ? (
        <FlatList
          key={`grid-${numColumns}`}
          data={filteredItems}
          keyExtractor={(item) => item.id}
          numColumns={numColumns}
          contentContainerStyle={[
            styles.listContent,
            numColumns > 1 && styles.listContentGrid,
          ]}
          renderItem={renderProductCard}
          ListEmptyComponent={
            <Card style={styles.emptyCard}>
              <Empty description="No products" />
            </Card>
          }
        />
      ) : (
        <FlatList
          data={filteredEntries}
          keyExtractor={(entry) => entry.id}
          contentContainerStyle={styles.listContent}
          renderItem={renderEntryRow}
          ListEmptyComponent={
            <Card style={styles.emptyCard}>
              <Empty description="No entries yet" />
            </Card>
          }
        />
      )}

      {/* Update Stock Modal */}
      <Modal
        open={modalOpen}
        title={selectedItem ? selectedItem.name : 'Update Stock'}
        onClose={closeModal}
        footer={
          <View style={styles.modalFooter}>
            <Button onPress={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="primary"
              loading={saving}
              onPress={handleSaveStock}
              icon={<Ionicons name="checkmark-outline" size={16} color="#ffffff" />}
            >
              Save
            </Button>
          </View>
        }
      >
        <View style={styles.modalBody}>
          <Segmented
            options={ENTRY_TYPE_OPTIONS}
            value={entryType}
            onChange={setEntryType}
            block
          />

          <Input
            label={entryType === 'adjust' ? 'New Stock' : 'Quantity'}
            value={qtyText}
            onChangeText={setQtyText}
            keyboardType="numeric"
            placeholder={entryType === 'adjust' ? 'e.g. 25' : 'e.g. 10'}
          />

          <Input
            label="Note"
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Optional note"
          />

          <View
            style={[
              styles.previewBox,
              {
                backgroundColor: theme.bg,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[styles.previewLabel, { color: theme.muted, fontFamily: theme.fontFamily }]}>
              Preview
            </Text>
            <Text style={[styles.previewValue, { color: theme.text, fontFamily: theme.fontFamily }]}>
              {currentStock} → {validQty ? previewNewStock : currentStock}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  containerNarrow: {
    paddingTop: 10,
    paddingHorizontal: 12,
    gap: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statsRowColumn: {
    flexDirection: 'column',
  },
  statCard: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  statCardFull: {
    flex: 0,
    flexBasis: 'auto',
    width: '100%',
  },
  statCardBody: {
    padding: 12,
  },
  filterCard: {},
  filterBody: {
    padding: 12,
    gap: 10,
  },
  filterTop: {
    gap: 10,
  },
  filterTopWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchWrap: {
    width: '100%',
  },
  searchWrapWide: {
    flex: 1,
    minWidth: 220,
  },
  segmentFilterRow: {
    flexDirection: 'row',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: 24,
    gap: 10,
  },
  listContentGrid: {
    marginHorizontal: -5,
  },
  gridItem: {
    flex: 1,
  },
  gridItemHalf: {
    maxWidth: '50%',
    paddingHorizontal: 5,
  },
  itemCard: {
    flex: 1,
  },
  itemCardBody: {
    padding: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  itemRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 10,
  },
  itemMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    flexShrink: 0,
  },
  thumbFallback: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  itemMeta: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  updateBtn: {
    flexShrink: 0,
  },
  updateBtnCompact: {
    alignSelf: 'flex-end',
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  entryCard: {},
  entryCardBody: {
    padding: 12,
    gap: 8,
  },
  entryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  entryTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  entryItemName: {
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  entryDate: {
    fontSize: 12,
    flexShrink: 0,
  },
  entryBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stockDelta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deltaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  entryNote: {
    fontSize: 13,
    flex: 1,
    textAlign: 'right',
  },
  emptyCard: {
    marginTop: 12,
  },
  modalBody: {
    gap: 14,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  previewValue: {
    fontSize: 15,
    fontWeight: '600',
  },
});
