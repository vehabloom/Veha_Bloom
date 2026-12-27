import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ScrollView,
  useWindowDimensions,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { listItems, upsertItem, deleteItem, CATEGORIES } from '../db';
import { money } from '../utils';
import { getItemImageUrl, getCategoryIcon } from '../utils/itemEmojis';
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

const GST_OPTIONS = ['0%', '5%', '12%', '18%', '28%'];
const UNIT_OPTIONS = ['each', 'pot', 'bunch', 'sapling', 'packet', 'kg'];
const SEGMENT_FILTERS = ['All', 'Nursery', 'Fancy'];
const SEGMENT_OPTIONS = ['Nursery', 'Fancy'];

export default function ItemsScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const { refreshTick, triggerRefresh, theme: rawTheme } = useApp();
  const theme = rawTheme || DEFAULT_THEME;

  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [failedImages, setFailedImages] = useState({});

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [segment, setSegment] = useState('Nursery');
  const [category, setCategory] = useState(CATEGORIES[0] || '');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('each');
  const [gst, setGst] = useState('5%');
  const [imageUrl, setImageUrl] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

  const isWide = width >= 768;
  const numColumns = width >= 1100 ? 3 : isWide ? 2 : 1;
  const isNarrowModal = width < 480;
  const gridItemMaxWidth =
    numColumns === 3 ? '33.3333%' : numColumns === 2 ? '50%' : '100%';

  const load = useCallback(async (q = search, cat = selectedCategory) => {
    try {
      const data = await listItems(q, cat);
      setItems(data);
    } catch (e) {
      message.error('Failed to load items: ' + (e?.message || String(e)));
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory]);

  useEffect(() => {
    load(search, selectedCategory);
  }, [search, selectedCategory, refreshTick, load]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      load(search, selectedCategory);
    });
    return unsub;
  }, [navigation, load, search, selectedCategory]);

  const filteredItems = useMemo(() => {
    if (segmentFilter === 'All') return items;
    return items.filter((it) => (it.segment || 'Nursery') === segmentFilter);
  }, [items, segmentFilter]);

  const activeCategoriesCount = useMemo(() => {
    const set = new Set(filteredItems.map((it) => it.category).filter(Boolean));
    return set.size;
  }, [filteredItems]);

  function openAdd() {
    setEditing(null);
    setName('');
    setSegment(segmentFilter !== 'All' ? segmentFilter : 'Nursery');
    setCategory(selectedCategory !== 'All' ? selectedCategory : CATEGORIES[0] || '');
    setPrice('');
    setUnit('each');
    setGst('5%');
    setImageUrl('');
    setTagsText('');
    setModalVisible(true);
  }

  function openEdit(it) {
    setEditing(it);
    setName(it.name || '');
    setSegment(it.segment || 'Nursery');
    setCategory(it.category || CATEGORIES[0] || '');
    setPrice(it.price != null ? String(it.price) : '');
    setUnit(it.unit || 'each');
    setGst(it.gst || '0%');
    setImageUrl(it.image_url || '');
    setTagsText(Array.isArray(it.tags) ? it.tags.join(', ') : String(it.tags || ''));
    setModalVisible(true);
  }

  async function handleSave() {
    if (!name.trim()) {
      message.warning('Product name is required');
      return;
    }
    const parsedPrice = Number(price);
    if (price.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      message.warning('Please enter a valid non-negative price');
      return;
    }
    const isEditing = Boolean(editing);
    setSaving(true);
    try {
      await upsertItem({
        id: editing ? editing.id : undefined,
        name: name.trim(),
        segment: segment || 'Nursery',
        category: category.trim(),
        price: parsedPrice,
        unit: unit.trim() || 'each',
        gst: gst.trim() || '0%',
        image_url: imageUrl.trim(),
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setModalVisible(false);
      message.success(isEditing ? 'Product updated' : 'Product added');
      await load(search, selectedCategory);
      triggerRefresh();
    } catch (e) {
      message.error('Could not save product: ' + (e?.message || String(e)));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(it) {
    const ok = await confirmAction(
      'Delete Item',
      `Are you sure you want to delete "${it.name}"?`
    );
    if (!ok) return;
    try {
      await deleteItem(it.id);
      if (modalVisible && editing?.id === it.id) {
        setModalVisible(false);
      }
      message.success('Product deleted');
      await load(search, selectedCategory);
      triggerRefresh();
    } catch (e) {
      message.error('Could not delete product: ' + (e?.message || String(e)));
    }
  }

  function renderItem({ item }) {
    const tags = Array.isArray(item.tags) ? item.tags : [];
    const itemSeg = item.segment || 'Nursery';
    const imageUri =
      item.image_url ||
      (typeof getItemImageUrl === 'function' ? getItemImageUrl(item) : '');
    const imageFailed = !imageUri || failedImages[item.id];
    const catIcon = getCategoryIcon
      ? getCategoryIcon(item.category)
      : { name: 'leaf-outline', color: theme.primary };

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
                  styles.emojiBox,
                  { backgroundColor: theme.primaryLight, borderColor: theme.border },
                ]}
              >
                {!imageFailed ? (
                  <Image
                    source={{ uri: imageUri }}
                    style={styles.thumbImage}
                    resizeMode="cover"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                  />
                ) : (
                  <Ionicons
                    name={catIcon.name || 'leaf-outline'}
                    size={22}
                    color={catIcon.color || theme.primary}
                  />
                )}
              </View>
              <View style={styles.cardMain}>
                <Text style={[styles.cardName, { color: theme.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text
                  style={[styles.cardCategory, { color: theme.muted }]}
                  numberOfLines={1}
                >
                  {item.category || 'Uncategorized'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.deleteIconBtn}
                onPress={() => handleDelete(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={16} color="#dc2626" />
              </TouchableOpacity>
            </View>

            <View style={styles.priceRow}>
              <View style={styles.priceValueWrap}>
                <Text style={[styles.priceText, { color: theme.primary }]}>
                  {money(item.price)}
                </Text>
                <Text style={[styles.unitText, { color: theme.muted }]}>
                  / {item.unit || 'each'}
                </Text>
              </View>
              <View style={styles.priceTagsWrap}>
                <Tag color={itemSeg === 'Fancy' ? '#7c3aed' : '#15803d'}>
                  {itemSeg}
                </Tag>
                <Tag color="#1d4ed8">
                  GST {item.gst || '0%'}
                </Tag>
              </View>
            </View>

            {tags.length > 0 && (
              <View style={styles.tagsRow}>
                {tags.map((tag, idx) => (
                  <Tag key={`${item.id}-tag-${idx}`}>#{tag}</Tag>
                ))}
              </View>
            )}
          </Card>
        </TouchableOpacity>
      </View>
    );
  }

  const filterCategories = ['All', ...CATEGORIES];

  return (
    <View style={[styles.container, !isWide && styles.containerNarrow, { backgroundColor: theme.bg }]}>
      <View style={[styles.topBar, !isWide && styles.topBarNarrow]}>
        {isWide ? (
          <Text style={[styles.title, { color: theme.text }]}>Products</Text>
        ) : null}
        <View style={styles.topActions}>
          <OnlineBadge />
          <Button type="primary" onPress={openAdd}>
            New
          </Button>
        </View>
      </View>

      <Card style={styles.summaryCard} bodyStyle={styles.summaryBar}>
        <View style={styles.summaryStat}>
          <Text style={[styles.summaryValue, { color: theme.primary }]}>
            {filteredItems.length}
          </Text>
          <Text style={[styles.summaryLabel, { color: theme.muted }]} numberOfLines={1}>
            Products
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: theme.border }]} />
        <View style={styles.summaryStat}>
          <Text style={[styles.summaryValue, { color: theme.primary }]}>
            {selectedCategory === 'All' && segmentFilter === 'All'
              ? CATEGORIES.length
              : activeCategoriesCount}
          </Text>
          <Text style={[styles.summaryLabel, { color: theme.muted }]} numberOfLines={1}>
            Categories
          </Text>
        </View>
      </Card>

      <View style={styles.searchSegRow}>
        <Input
          style={styles.searchBar}
          prefix={<Ionicons name="search-outline" size={16} color={theme.muted} />}
          placeholder="Search products..."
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

        <View
          style={[
            styles.segGroup,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {SEGMENT_FILTERS.map((seg) => {
            const active = segmentFilter === seg;
            return (
              <TouchableOpacity
                key={seg}
                style={[
                  styles.segPill,
                  active && { backgroundColor: theme.primary },
                ]}
                onPress={() => setSegmentFilter(seg)}
              >
                <Text
                  style={[
                    styles.segPillText,
                    { color: active ? '#ffffff' : theme.muted },
                  ]}
                >
                  {seg}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.pillsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillsScroll}
        >
          {filterCategories.map((cat) => {
            const active = selectedCategory === cat;
            const catIcon =
              cat === 'All'
                ? { name: 'sparkles-outline', color: theme.primary }
                : getCategoryIcon
                  ? getCategoryIcon(cat)
                  : { name: 'leaf-outline', color: theme.primary };
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.filterPill,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  active && {
                    backgroundColor: theme.primary,
                    borderColor: theme.primary,
                  },
                ]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Ionicons
                  name={catIcon.name || 'leaf-outline'}
                  size={13}
                  color={active ? '#ffffff' : catIcon.color || theme.muted}
                />
                <Text
                  style={[
                    styles.filterPillText,
                    { color: theme.text },
                    active && styles.filterPillTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          key={`items-cols-${numColumns}`}
          data={filteredItems}
          keyExtractor={(it) => it.id}
          numColumns={numColumns}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContent,
            numColumns > 1 && styles.listContentGrid,
          ]}
          ListEmptyComponent={
            <Empty
              icon={<Ionicons name="leaf-outline" size={34} color={theme.muted} />}
              description="No products"
            />
          }
        />
      )}

      <Modal
        open={modalVisible}
        title={editing ? 'Edit Product' : 'New Product'}
        onClose={() => setModalVisible(false)}
        width={520}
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
            placeholder="e.g. Rose Plant (Red)"
            value={name}
            onChangeText={setName}
          />

          <View>
            <Text style={[styles.fieldLabel, { color: theme.text }]}>Segment</Text>
            <View style={styles.optionRow}>
              {SEGMENT_OPTIONS.map((seg) => {
                const active = segment === seg;
                return (
                  <TouchableOpacity
                    key={seg}
                    style={[
                      styles.optionPill,
                      { backgroundColor: theme.bg, borderColor: theme.border },
                      active && {
                        backgroundColor: theme.primaryLight,
                        borderColor: theme.primary,
                      },
                    ]}
                    onPress={() => setSegment(seg)}
                  >
                    <Ionicons
                      name={seg === 'Fancy' ? 'sparkles-outline' : 'leaf-outline'}
                      size={13}
                      color={active ? theme.primary : theme.muted}
                    />
                    <Text
                      style={[
                        styles.optionPillText,
                        { color: theme.muted },
                        active && { color: theme.primary },
                      ]}
                    >
                      {seg}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View>
            <Text style={[styles.fieldLabel, { color: theme.text }]}>Category</Text>
            <View style={styles.optionRow}>
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                const catIcon = getCategoryIcon
                  ? getCategoryIcon(cat)
                  : { name: 'leaf-outline', color: theme.primary };
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.optionPill,
                      { backgroundColor: theme.bg, borderColor: theme.border },
                      active && {
                        backgroundColor: theme.primaryLight,
                        borderColor: theme.primary,
                      },
                    ]}
                    onPress={() => setCategory(cat)}
                  >
                    <Ionicons
                      name={catIcon.name || 'leaf-outline'}
                      size={13}
                      color={active ? theme.primary : catIcon.color || theme.muted}
                    />
                    <Text
                      style={[
                        styles.optionPillText,
                        { color: theme.muted },
                        active && { color: theme.primary },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.twoColRow, isNarrowModal && styles.twoColRowStacked]}>
            <View style={isNarrowModal ? styles.fullCol : styles.halfCol}>
              <Input
                label="Price (₹) *"
                placeholder="0.00"
                value={price}
                onChangeText={setPrice}
                keyboardType="numeric"
              />
            </View>
            <View style={isNarrowModal ? styles.fullCol : styles.halfCol}>
              <Input
                label="Image URL"
                placeholder="https://images.unsplash.com/..."
                value={imageUrl}
                onChangeText={setImageUrl}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          <View>
            <Text style={[styles.fieldLabel, { color: theme.text }]}>Unit</Text>
            <View style={styles.optionRow}>
              {UNIT_OPTIONS.map((u) => {
                const active = unit === u;
                return (
                  <TouchableOpacity
                    key={u}
                    style={[
                      styles.optionPill,
                      { backgroundColor: theme.bg, borderColor: theme.border },
                      active && {
                        backgroundColor: theme.primaryLight,
                        borderColor: theme.primary,
                      },
                    ]}
                    onPress={() => setUnit(u)}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        { color: theme.muted },
                        active && { color: theme.primary },
                      ]}
                    >
                      {u}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Input
              style={styles.customUnitInput}
              placeholder="Custom unit"
              value={unit}
              onChangeText={setUnit}
            />
          </View>

          <View>
            <Text style={[styles.fieldLabel, { color: theme.text }]}>GST %</Text>
            <View style={styles.optionRow}>
              {GST_OPTIONS.map((g) => {
                const active = gst === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.optionPill,
                      { backgroundColor: theme.bg, borderColor: theme.border },
                      active && {
                        backgroundColor: theme.primaryLight,
                        borderColor: theme.primary,
                      },
                    ]}
                    onPress={() => setGst(g)}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        { color: theme.muted },
                        active && { color: theme.primary },
                      ]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Input
            label="Tags"
            placeholder="flowering, red, outdoor"
            value={tagsText}
            onChangeText={setTagsText}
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
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#1e293b', flexShrink: 1 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },

  summaryCard: { marginBottom: 12 },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  summaryStat: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  summaryValue: { fontSize: 18, fontWeight: '600', color: '#2e7d32' },
  summaryLabel: { fontSize: 13, color: '#64748b', fontWeight: '500', flexShrink: 1 },
  summaryDivider: { width: 1, height: 22, backgroundColor: '#e2e8f0', marginHorizontal: 14 },

  searchSegRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  searchBar: { flex: 1, minWidth: 220 },
  segGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderWidth: 1,
    borderRadius: 8,
    padding: 3,
    gap: 2,
  },
  segPill: {
    paddingHorizontal: 12,
    height: '100%',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segPillText: { fontSize: 12, fontWeight: '600' },
  clearBtn: { padding: 4 },
  clearBtnText: { color: '#64748b', fontSize: 15, fontWeight: '600' },

  pillsContainer: { marginBottom: 12 },
  pillsScroll: { gap: 8, paddingVertical: 2 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  filterPillActive: {
    backgroundColor: '#2e7d32',
    borderColor: '#2e7d32',
  },
  filterPillText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  filterPillTextActive: { color: '#fff' },

  listContent: { paddingBottom: 24 },
  listContentGrid: { marginHorizontal: -6 },
  cardWrapper: { flex: 1, marginBottom: 12 },
  cardWrapperGrid: { paddingHorizontal: 6 },
  cardBody: { padding: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emojiBox: {
    width: 48,
    height: 48,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#f1f8e9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#dcedc8',
    flexShrink: 0,
  },
  thumbImage: { width: '100%', height: '100%' },
  cardMain: { flex: 1, minWidth: 0 },
  cardName: { fontSize: 15, fontWeight: '600', color: '#1e293b' },
  cardCategory: { fontSize: 12, color: '#64748b', marginTop: 2 },
  deleteIconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    flexShrink: 0,
  },
  deleteIconText: { fontSize: 15 },

  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 8,
  },
  priceValueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  priceTagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  priceText: { fontSize: 17, fontWeight: '600', color: '#2e7d32' },
  unitText: { fontSize: 13, color: '#64748b' },

  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },

  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  emptyTextWrap: { alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#334155', marginBottom: 4 },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center' },

  modalForm: { gap: 12 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  twoColRow: { flexDirection: 'row', gap: 10 },
  twoColRowStacked: { flexDirection: 'column' },
  halfCol: { flex: 1, minWidth: 0 },
  fullCol: { width: '100%' },
  customUnitInput: { marginTop: 6 },

  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  optionPillText: { fontSize: 12, fontWeight: '600', color: '#475569' },

  modalFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  modalRightBtns: { flexDirection: 'row', gap: 8 },
});
