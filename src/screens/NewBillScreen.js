import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
  Platform,
  useWindowDimensions,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  listCustomers,
  upsertCustomer,
  listItems,
  listCategories,
  listBills,
  getBillWithItems,
  deleteBill,
  createBill,
} from '../db';
import { CATEGORIES, money, parseGstRate, formatRelative, uid, gstinPlaceholder } from '../utils';
import { getItemImageUrl, getCategoryIcon } from '../utils/itemEmojis';
import { useApp } from '../context/AppContext';
import { Button, Empty, Input, Modal, Segmented, Tag, message } from '../components/antd';

const DEFAULT_THEME = {
  primary: '#991b1b',
  primaryLight: '#fef2f2',
  bg: '#f5f6f8',
  surface: '#ffffff',
  text: '#1A1A1A',
  muted: '#6b7280',
  border: '#e5e7eb',
  fontFamily: 'Plus Jakarta Sans',
  brandFontFamily: 'Poppins',
  isDark: false,
};

const SEGMENT_FILTERS = [
  { key: 'All', label: 'All' },
  { key: 'Nursery', label: 'Nursery' },
  { key: 'Fancy', label: 'Fancy' },
];

const PAYMENT_METHODS = [
  { key: 'CASH', label: 'CASH', dbValue: 'Cash' },
  { key: 'UPI', label: 'UPI', dbValue: 'UPI' },
  { key: 'CARD', label: 'CARD', dbValue: 'Card' },
  { key: 'SPLIT', label: 'SPLIT', dbValue: 'Split' },
];

export default function NewBillScreen({ navigation }) {
  const { refreshTick, triggerRefresh, theme: ctxTheme } = useApp();
  const theme = ctxTheme || DEFAULT_THEME;
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const searchInputRef = useRef(null);
  const lastAppliedDiscountRef = useRef(0);

  const [billModalOpen, setBillModalOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [drafts, setDrafts] = useState([]);

  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [failedImages, setFailedImages] = useState({});

  const [customer, setCustomer] = useState(null);
  const [custModal, setCustModal] = useState(false);
  const [custSearch, setCustSearch] = useState('');

  // Quick New Customer modal
  const [newCustModal, setNewCustModal] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustGstin, setNewCustGstin] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [savingCust, setSavingCust] = useState(false);

  const [cart, setCart] = useState([]);
  const [discountInput, setDiscountInput] = useState('');
  const [discountType, setDiscountType] = useState('amount');
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [resumedDraftId, setResumedDraftId] = useState(null);

  // Custom / Manual item modal
  const [showManual, setShowManual] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualQty, setManualQty] = useState('1');
  const [manualPrice, setManualPrice] = useState('');
  const [manualGst, setManualGst] = useState('0%');

  // Saved / Hold drafts modal
  const [draftsModal, setDraftsModal] = useState(false);

  // Payment, Cash Tender & Split Payment modals
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [tenderModal, setTenderModal] = useState(false);
  const [cashGiven, setCashGiven] = useState('');
  const [splitModal, setSplitModal] = useState(false);
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [splitCard, setSplitCard] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [cList, iList, pendingBills, catList] = await Promise.all([
        listCustomers(),
        listItems(),
        listBills('', { status: 'pending' }),
        listCategories(),
      ]);
      setCustomers(cList || []);
      setItems(iList || []);
      setDrafts(pendingBills || []);
      setCategories(catList || []);
    } catch (err) {
      message.error(err?.message || 'Failed to load catalog');
    }
  }, []);

  useEffect(() => {
    load();
    if (navigation && typeof navigation.addListener === 'function') {
      return navigation.addListener('focus', load);
    }
    return undefined;
  }, [navigation, load, refreshTick]);

  // Web keyboard shortcut: F2 or / focuses search input
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.key === '/') {
        const tag = (e.target && e.target.tagName) || '';
        const isEditable =
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          (e.target && e.target.isContentEditable);
        if (!isEditable) {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const segmentItems = useMemo(() => {
    if (segmentFilter === 'All') return items;
    return items.filter((it) => (it.segment || 'Nursery') === segmentFilter);
  }, [items, segmentFilter]);

  const visibleCategories = useMemo(() => {
    const segCats = (
      categories.length > 0
        ? categories
            .filter(
              (c) => segmentFilter === 'All' || (c.segment || 'Nursery') === segmentFilter
            )
            .map((c) => c.name)
        : CATEGORIES
    ).filter(Boolean);
    const list = [...segCats];
    segmentItems.forEach((it) => {
      if (it.category && !list.includes(it.category)) {
        list.push(it.category);
      }
    });
    return ['All', ...list];
  }, [categories, segmentFilter, segmentItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return segmentItems.filter((it) => {
      if (selectedCategory !== 'All' && it.category !== selectedCategory) {
        return false;
      }

      if (!q) return true;
      const inName = (it.name || '').toLowerCase().includes(q);
      const inCat = (it.category || '').toLowerCase().includes(q);
      return inName || inCat;
    });
  }, [segmentItems, search, selectedCategory]);

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
    );
  }, [customers, custSearch]);

  const cartQtyByItemId = useMemo(() => {
    const map = {};
    cart.forEach((c) => {
      if (c.item_id) {
        map[c.item_id] = (map[c.item_id] || 0) + c.qty;
      }
    });
    return map;
  }, [cart]);

  const itemCount = useMemo(
    () => cart.reduce((sum, c) => sum + c.qty, 0),
    [cart]
  );

  // Responsive grid columns accounting for the 360px bill panel on wide screens
  const numCols = useMemo(() => {
    if (width >= 1200) return 5;
    if (width >= 960) return 4;
    if (width >= 860) return 3;
    if (width >= 768) return 2;
    if (width >= 520) return 3;
    return 2;
  }, [width]);

  const cardWidthPct = `${(100 / numCols).toFixed(4)}%`;

  function addItem(it) {
    setCart((prev) => {
      const existing = prev.find((c) => c.item_id === it.id);
      if (existing) {
        return prev.map((c) =>
          c.item_id === it.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [
        ...prev,
        {
          id: uid(),
          item_id: it.id,
          name: it.name,
          qty: 1,
          price: Number(it.price) || 0,
          gst: it.gst || '0%',
          unit: it.unit || 'each',
        },
      ];
    });
  }

  function addManualItem() {
    const name = manualName.trim();
    if (!name) {
      message.warning('Enter item name');
      return;
    }
    const rawPrice = Number(manualPrice);
    if (manualPrice.trim() === '' || Number.isNaN(rawPrice) || rawPrice < 0) {
      message.warning('Enter a valid price');
      return;
    }
    const qty = Math.max(1, Number(manualQty) || 1);
    const price = Math.max(0, rawPrice);
    const gst = manualGst.trim() || '0%';
    setCart((prev) => [
      ...prev,
      {
        id: uid(),
        item_id: null,
        name,
        qty,
        price,
        gst,
        unit: 'each',
      },
    ]);
    setManualName('');
    setManualQty('1');
    setManualPrice('');
    setManualGst('0%');
    setShowManual(false);
    message.success('Added custom item');
  }

  function updateQty(id, delta) {
    setCart((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  }

  function removeItem(id) {
    setCart((prev) => prev.filter((c) => c.id !== id));
  }

  function clearCart(notify = false) {
    setCart([]);
    setDiscountInput('');
    setDiscountType('amount');
    lastAppliedDiscountRef.current = 0;
    setShowDiscountInput(false);
    setResumedDraftId(null);
    if (notify) {
      message.info('Bill cleared');
    }
  }

  function openNewCustomerModal() {
    setNewCustName('');
    setNewCustPhone('');
    setNewCustGstin('');
    setNewCustAddress('');
    setNewCustModal(true);
  }

  async function handleSaveNewCustomer() {
    if (!newCustName.trim()) {
      message.warning('Customer name is required');
      return;
    }
    setSavingCust(true);
    try {
      const saved = await upsertCustomer({
        name: newCustName.trim(),
        phone: newCustPhone.trim(),
        gstin: newCustGstin.trim().toUpperCase(),
        address: newCustAddress.trim(),
      });
      setNewCustModal(false);
      const cList = await listCustomers();
      setCustomers(cList || []);
      setCustomer(saved);
      if (triggerRefresh) triggerRefresh();
      message.success('Customer added & selected');
    } catch (e) {
      message.error('Could not save customer: ' + (e?.message || String(e)));
    } finally {
      setSavingCust(false);
    }
  }

  function handleApplyDiscount() {
    const val = Math.max(0, Number(discountInput) || 0);
    if (val > 0 && val !== lastAppliedDiscountRef.current) {
      lastAppliedDiscountRef.current = val;
      message.success('Discount applied');
    } else if (val === 0) {
      lastAppliedDiscountRef.current = 0;
    }
  }

  const totals = useMemo(() => {
    let subtotal = 0;
    let gstTotal = 0;
    const preparedItems = cart.map((c) => {
      const lineBase = c.qty * c.price;
      const rate = parseGstRate(c.gst);
      const gstAmt = Number(((lineBase * rate) / 100).toFixed(2));
      subtotal += lineBase;
      gstTotal += gstAmt;
      return {
        item_id: c.item_id,
        name: c.name,
        qty: c.qty,
        price: c.price,
        gst: c.gst || '0%',
        gst_amount: gstAmt,
      };
    });
    subtotal = Number(subtotal.toFixed(2));
    gstTotal = Number(gstTotal.toFixed(2));
    const val = Math.max(0, Number(discountInput) || 0);
    const discount =
      discountType === 'percent'
        ? Math.min(subtotal, Math.round((subtotal * val) / 100))
        : Math.min(subtotal, val);
    const total = Number(Math.max(0, subtotal - discount + gstTotal).toFixed(2));
    return { subtotal, discount, gstTotal, total, preparedItems };
  }, [cart, discountInput, discountType]);

  const totalQty = useMemo(
    () => cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0),
    [cart]
  );

  const quickCashOptions = useMemo(() => {
    const total = totals.total;
    const roundUps = [];
    const denoms = [50, 100, 500, 1000, 2000];
    for (const denom of denoms) {
      const nextVal = Math.ceil((total + 0.01) / denom) * denom;
      if (nextVal > total && !roundUps.includes(nextVal)) {
        roundUps.push(nextVal);
      }
    }
    roundUps.sort((a, b) => a - b);
    return [
      { key: 'exact', label: `Exact (${money(total)})`, value: total },
      ...roundUps.slice(0, 4).map((val) => ({
        key: `round-${val}`,
        label: money(val),
        value: val,
      })),
    ];
  }, [totals.total]);

  const cashGivenNum = Number(cashGiven) || 0;
  const changeGiven = Math.max(0, Number((cashGivenNum - totals.total).toFixed(2)));
  const cashShort = cashGiven !== '' && cashGivenNum < totals.total;

  const splitCashNum = Math.max(0, Number(splitCash) || 0);
  const splitUpiNum = Math.max(0, Number(splitUpi) || 0);
  const splitCardNum = Math.max(0, Number(splitCard) || 0);
  const splitSum = Number((splitCashNum + splitUpiNum + splitCardNum).toFixed(2));

  async function submitBill({
    status,
    payType,
    cashAmt,
    changeAmt,
    splitDetails = null,
    successMsg = null,
  }) {
    if (cart.length === 0) {
      message.warning(
        status === 'pending'
          ? 'Add items to hold'
          : 'Add items first'
      );
      return;
    }
    const paidTotal = totals.total;
    setSaving(true);
    try {
      const billData = {
        customer_id: customer ? customer.id : null,
        customer_name: customer ? customer.name : 'Walk-in',
        order_type: 'counter',
        table_no: '',
        subtotal: totals.subtotal,
        discount: totals.discount,
        gst_total: totals.gstTotal,
        total: paidTotal,
        payment_type: payType,
        cash_given: cashAmt,
        change_given: changeAmt,
        ...(splitDetails ? { split_details: splitDetails } : {}),
        status,
      };
      await createBill(billData, totals.preparedItems);
      if (resumedDraftId) {
        try {
          await deleteBill(resumedDraftId);
        } catch {
          // Non-fatal if draft already removed
        }
      }
      setTenderModal(false);
      setSplitModal(false);
      setBillModalOpen(false);
      clearCart();
      setCustomer(null);
      setCashGiven('');
      setSplitCash('');
      setSplitUpi('');
      setSplitCard('');
      await load();
      if (triggerRefresh) triggerRefresh();
      if (status === 'pending') {
        message.success('Bill held');
      } else if (successMsg) {
        message.success(successMsg);
      } else {
        message.success('Bill paid • ' + money(paidTotal));
      }
    } catch (err) {
      message.error(err?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  }

  function handlePayPress() {
    if (cart.length === 0) {
      message.warning('Add items first');
      return;
    }
    if (paymentMethod === 'CASH') {
      setCashGiven(String(totals.total));
      setTenderModal(true);
      return;
    }
    if (paymentMethod === 'SPLIT') {
      setSplitCash('');
      setSplitUpi('');
      setSplitCard('');
      setSplitModal(true);
      return;
    }
    const methodObj =
      PAYMENT_METHODS.find((m) => m.key === paymentMethod) || PAYMENT_METHODS[0];
    submitBill({
      status: 'paid',
      payType: methodObj.dbValue,
      cashAmt: 0,
      changeAmt: 0,
    });
  }

  function handleConfirmSplitPayment() {
    if (splitSum !== totals.total || saving) return;
    const splitDetails = {
      cash: splitCashNum,
      upi: splitUpiNum,
      card: splitCardNum,
    };
    const parts = [];
    if (splitCashNum > 0) parts.push(`Cash ${money(splitCashNum)}`);
    if (splitUpiNum > 0) parts.push(`UPI ${money(splitUpiNum)}`);
    if (splitCardNum > 0) parts.push(`Card ${money(splitCardNum)}`);
    const breakdown = parts.join(' + ');
    submitBill({
      status: 'paid',
      payType: 'SPLIT',
      cashAmt: 0,
      changeAmt: 0,
      splitDetails,
      successMsg: `Split payment • ${money(totals.total)}${breakdown ? ` (${breakdown})` : ''}`,
    });
  }

  async function handleResumeDraft(draft) {
    try {
      const { bill, items: billItems } = await getBillWithItems(draft.id);
      if (!bill) return;
      const mapped = (billItems || []).map((bi) => ({
        id: uid(),
        item_id: bi.item_id || null,
        name: bi.name,
        qty: Number(bi.qty) || 1,
        price: Number(bi.price) || 0,
        gst: bi.gst || '0%',
        unit: 'each',
      }));
      setCart(mapped);
      if (Number(bill.discount) > 0) {
        setDiscountType('amount');
        setDiscountInput(String(bill.discount));
        lastAppliedDiscountRef.current = Number(bill.discount);
        setShowDiscountInput(true);
      } else {
        setDiscountType('amount');
        setDiscountInput('');
        lastAppliedDiscountRef.current = 0;
        setShowDiscountInput(false);
      }
      if (bill.customer_id) {
        const matched = customers.find((c) => c.id === bill.customer_id);
        setCustomer(
          matched || { id: bill.customer_id, name: bill.customer_name || 'Customer' }
        );
      } else {
        setCustomer(null);
      }
      setResumedDraftId(bill.id);
      setDraftsModal(false);
      if (!isWide) setBillModalOpen(true);
      message.info('Draft loaded into bill');
    } catch (err) {
      message.error(err?.message || 'Could not load draft');
    }
  }

  async function handleDeleteDraft(id) {
    try {
      await deleteBill(id);
      await load();
      if (triggerRefresh) triggerRefresh();
      message.success('Draft deleted');
    } catch (err) {
      message.error(err?.message || 'Failed to delete draft');
    }
  }

  const subtleTint = theme.isDark
    ? 'rgba(255,255,255,0.06)'
    : theme.primaryLight || '#fef2f2';

  const fontStyle = theme.fontFamily ? { fontFamily: theme.fontFamily } : null;
  const brandFontStyle = theme.brandFontFamily
    ? { fontFamily: theme.brandFontFamily }
    : fontStyle;

  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.bg,
      borderColor: theme.border,
      color: theme.text,
    },
  ];

  function renderCatalogSection() {
    const visualBg = theme.isDark ? '#0f172a' : '#f3f4f6';
    const badgeBg = theme.isDark ? '#1e293b' : '#f3f4f6';

    return (
      <View style={[styles.catalogPane, { backgroundColor: theme.bg }]}>
        {/* 1. Top Search Bar Row */}
        <View
          style={[
            styles.topBar,
            !isWide && { flexWrap: 'wrap' },
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <Input
            ref={searchInputRef}
            style={[
              styles.searchWrap,
              !isWide ? { minWidth: 220 } : { minWidth: 0 },
            ]}
            containerStyle={styles.searchContainer}
            inputStyle={[styles.searchInput, fontStyle]}
            placeholder="Search items..."
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            prefix={
              <Ionicons
                name="search-outline"
                size={16}
                color={theme.muted}
              />
            }
            suffix={
              <View style={styles.searchSuffixRow}>
                {search.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => setSearch('')}
                    style={styles.searchClearBtn}
                  >
                    <Ionicons name="close" size={16} color={theme.muted} />
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={() => setShowManual(true)}
                  style={[
                    styles.inlineCustomBtn,
                    {
                      borderColor: theme.border,
                      backgroundColor: theme.bg,
                    },
                  ]}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.inlineCustomTxt, fontStyle, { color: theme.text }]}>
                    + Custom
                  </Text>
                </TouchableOpacity>
              </View>
            }
          />

          <View
            style={[
              styles.gstSegGroup,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            {SEGMENT_FILTERS.map((sf) => {
              const active = segmentFilter === sf.key;
              return (
                <TouchableOpacity
                  key={sf.key}
                  onPress={() => {
                    setSegmentFilter(sf.key);
                    setSelectedCategory('All');
                  }}
                  style={[
                    styles.gstSegPill,
                    active && { backgroundColor: theme.primary },
                  ]}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.gstSegTxt,
                      fontStyle,
                      { color: active ? '#ffffff' : theme.muted },
                    ]}
                  >
                    {sf.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 2. Category Capsule Strip */}
        <View
          style={[
            styles.catStripWrap,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.catScroll}
            contentContainerStyle={styles.catRow}
          >
            {visibleCategories.map((cat) => {
              const active = selectedCategory === cat;
              const matchedCat = categories.find((c) => c.name === cat);
              const catIcon =
                cat === 'All'
                  ? { name: 'sparkles-outline', color: theme.primary }
                  : matchedCat?.icon
                    ? { name: matchedCat.icon, color: theme.primary }
                    : getCategoryIcon
                      ? getCategoryIcon(cat)
                      : { name: 'leaf-outline', color: theme.primary };
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catPill,
                    {
                      backgroundColor: active ? theme.primary : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                    },
                  ]}
                  onPress={() => setSelectedCategory(cat)}
                  activeOpacity={0.78}
                >
                  <View
                    style={[
                      styles.catEmojiBadge,
                      {
                        backgroundColor: active
                          ? 'rgba(255,255,255,0.22)'
                          : badgeBg,
                      },
                    ]}
                  >
                    <Ionicons
                      name={catIcon.name || 'leaf-outline'}
                      size={13}
                      color={active ? '#ffffff' : catIcon.color || theme.primary}
                    />
                  </View>
                  <Text
                    style={[
                      styles.catPillTxt,
                      fontStyle,
                      { color: active ? '#ffffff' : theme.text },
                    ]}
                    numberOfLines={1}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* 3. Product Grid */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.gridScrollContent}
        >
          <View style={styles.itemGrid}>
            {filteredItems.map((it) => {
              const inCartQty = cartQtyByItemId[it.id] || 0;
              const imageUri =
                it.image_url ||
                (typeof getItemImageUrl === 'function' ? getItemImageUrl(it) : '');
              const imageFailed = !imageUri || failedImages[it.id];
              const fallbackIcon = getCategoryIcon
                ? getCategoryIcon(it.category)
                : { name: 'leaf-outline', color: theme.primary };

              return (
                <View
                  key={it.id}
                  style={[styles.gridCell, { width: cardWidthPct }]}
                >
                  <TouchableOpacity
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: inCartQty > 0 ? theme.primary : theme.border,
                      },
                    ]}
                    onPress={() => addItem(it)}
                    activeOpacity={0.78}
                  >
                    <View
                      style={[
                        styles.itemCardTop,
                        { backgroundColor: visualBg },
                      ]}
                    >
                      {!imageFailed ? (
                        <Image
                          source={{ uri: imageUri }}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [it.id]: true }))
                          }
                        />
                      ) : (
                        <Ionicons
                          name={fallbackIcon.name || 'leaf-outline'}
                          size={38}
                          color={fallbackIcon.color || theme.primary}
                        />
                      )}
                      {inCartQty > 0 ? (
                        <View
                          style={[
                            styles.qtyBadge,
                            { backgroundColor: theme.primary },
                          ]}
                        >
                          <Text style={[styles.qtyBadgeTxt, fontStyle]}>{inCartQty}</Text>
                        </View>
                      ) : null}
                    </View>

                    <Text
                      style={[styles.itemName, fontStyle, { color: theme.text }]}
                      numberOfLines={2}
                    >
                      {it.name}
                    </Text>

                    <View style={styles.itemBottomRow}>
                      <Text style={[styles.itemPrice, fontStyle, { color: theme.text }]}>
                        {money(it.price)}
                      </Text>
                      <View style={styles.itemMetaRight}>
                        <Text
                          style={[styles.itemMetaTag, fontStyle, { color: theme.muted }]}
                          numberOfLines={1}
                        >
                          {it.unit || 'each'}
                        </Text>
                        <Text
                          style={[
                            styles.itemStockTxt,
                            fontStyle,
                            { color: (it.stock ?? 25) === 0 ? '#dc2626' : theme.muted },
                          ]}
                          numberOfLines={1}
                        >
                          {(it.stock ?? 25) === 0 ? 'Out' : `${it.stock ?? 25} left`}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                </View>
              );
            })}

            {filteredItems.length === 0 ? (
              <Empty
                icon={<Ionicons name="leaf-outline" size={32} color={theme.muted} />}
                description="No items found"
                style={{ width: '100%', paddingVertical: 48 }}
              />
            ) : null}
          </View>
        </ScrollView>
      </View>
    );
  }

  function renderBillPanel() {
    const footerBg = theme.isDark ? theme.surface : '#f9fafb';
    const tableHeaderBg = theme.isDark ? '#0f172a' : '#f9fafb';

    return (
      <View
        style={[
          styles.billPanel,
          isWide
            ? {
                width: 360,
                borderLeftWidth: 1,
                borderColor: theme.border,
              }
            : { flex: 1 },
          { backgroundColor: theme.surface },
        ]}
      >
        {/* Bill Header */}
        <View
          style={[styles.billHeader, { borderBottomColor: theme.border }]}
        >
          <View style={styles.billHeaderLeft}>
            {!isWide ? (
              <TouchableOpacity
                style={[
                  styles.headerActionBtn,
                  {
                    borderColor: theme.border,
                    backgroundColor: theme.bg,
                  },
                ]}
                onPress={() => setBillModalOpen(false)}
                activeOpacity={0.75}
              >
                <Text style={[styles.headerActionTxt, fontStyle, { color: theme.text }]}>
                  ← Catalog
                </Text>
              </TouchableOpacity>
            ) : null}
            <Text style={[styles.billTitle, brandFontStyle, { color: theme.text }]}>Bill</Text>
          </View>

          <View style={styles.billHeaderRight}>
            <TouchableOpacity
              style={[
                styles.headerActionBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                },
              ]}
              onPress={() => {
                load();
                setDraftsModal(true);
              }}
              activeOpacity={0.75}
            >
              <Text style={[styles.headerActionTxt, fontStyle, { color: theme.text }]}>
                Saved
              </Text>
              {drafts.length > 0 ? (
                <View
                  style={[
                    styles.headerCountBadge,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text style={[styles.headerCountTxt, fontStyle]}>{drafts.length}</Text>
                </View>
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.headerActionBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                  opacity: cart.length === 0 || saving ? 0.45 : 1,
                },
              ]}
              disabled={cart.length === 0 || saving}
              onPress={() =>
                submitBill({
                  status: 'pending',
                  payType: 'Pending',
                  cashAmt: 0,
                  changeAmt: 0,
                })
              }
              activeOpacity={0.75}
            >
              <Text style={[styles.headerActionTxt, fontStyle, { color: theme.text }]}>
                Hold
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.headerActionBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                  opacity: cart.length === 0 ? 0.45 : 1,
                },
              ]}
              disabled={cart.length === 0}
              onPress={() => clearCart(true)}
              activeOpacity={0.75}
            >
              <Text style={[styles.headerActionTxt, fontStyle, { color: theme.text }]}>
                Clear
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Controls Row: Customer Selector */}
        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[
              styles.customerSelectorBtn,
              {
                backgroundColor: customer ? subtleTint : theme.bg,
                borderColor: customer ? theme.primary : theme.border,
              },
            ]}
            onPress={() => setCustModal(true)}
            activeOpacity={0.75}
          >
            <View style={styles.customerSelectorLeft}>
              <Ionicons
                name="person-outline"
                size={15}
                color={customer ? theme.primary : theme.muted}
              />
              <Text
                style={[
                  styles.customerSelectorTxt,
                  fontStyle,
                  { color: customer ? theme.primary : theme.text },
                ]}
                numberOfLines={1}
              >
                {customer ? customer.name : 'Walk-in'}
              </Text>
            </View>
            <Tag>Change</Tag>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.newCustBtn,
              {
                backgroundColor: subtleTint,
                borderColor: theme.primary,
              },
            ]}
            onPress={openNewCustomerModal}
            activeOpacity={0.75}
          >
            <Ionicons name="person-add-outline" size={14} color={theme.primary} />
            <Text style={[styles.newCustBtnTxt, fontStyle, { color: theme.primary }]}>
              New
            </Text>
          </TouchableOpacity>
        </View>

        {/* Itemized Table Header */}
        <View
          style={[
            styles.tableHeader,
            {
              backgroundColor: tableHeaderBg,
              borderColor: theme.border,
            },
          ]}
        >
          <Text
            style={[
              styles.thText,
              fontStyle,
              { flex: 1, minWidth: 0, paddingRight: 6, color: theme.muted },
            ]}
          >
            ITEM
          </Text>
          <Text
            style={[
              styles.thText,
              fontStyle,
              { width: 84, textAlign: 'center', color: theme.muted },
            ]}
          >
            QTY
          </Text>
          <Text
            style={[
              styles.thText,
              fontStyle,
              { width: 76, textAlign: 'right', color: theme.muted },
            ]}
          >
            AMOUNT
          </Text>
          <View style={{ width: 20 }} />
        </View>

        {/* Cart Body */}
        <ScrollView style={styles.billItemsScroll}>
          {cart.length === 0 ? (
            <View style={styles.emptyCartBox}>
              <Ionicons name="cart-outline" size={34} color={theme.muted} />
              <Text style={[styles.emptyCartTxt, fontStyle, { color: theme.muted }]}>
                Tap items to add
              </Text>
            </View>
          ) : (
            cart.map((c) => (
              <View
                key={c.id}
                style={[styles.cartRow, { borderBottomColor: theme.border }]}
              >
                <View style={{ flex: 1, minWidth: 0, paddingRight: 6 }}>
                  <Text
                    style={[styles.cartItemName, fontStyle, { color: theme.text }]}
                    numberOfLines={1}
                  >
                    {c.name}
                  </Text>
                  <Text style={[styles.cartItemSub, fontStyle, { color: theme.muted }]}>
                    {money(c.price)}
                    {c.gst && c.gst !== '0%' ? ` • ${c.gst}` : ''}
                  </Text>
                </View>

                <View
                  style={[
                    styles.qtyControls,
                    { backgroundColor: theme.bg, borderColor: theme.border },
                  ]}
                >
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateQty(c.id, -1)}
                  >
                    <Ionicons name="remove" size={14} color={theme.text} />
                  </TouchableOpacity>
                  <Text style={[styles.qtyNum, fontStyle, { color: theme.text }]}>
                    {c.qty}
                  </Text>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateQty(c.id, 1)}
                  >
                    <Ionicons name="add" size={14} color={theme.text} />
                  </TouchableOpacity>
                </View>

                <Text
                  style={[styles.cartLineTotal, fontStyle, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {money(c.qty * c.price)}
                </Text>

                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => removeItem(c.id)}
                >
                  <Ionicons name="close" size={15} color={theme.muted} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>

        {/* Bill Footer */}
        <View
          style={[
            styles.billFooter,
            { borderTopColor: theme.border, backgroundColor: footerBg },
          ]}
        >
          <View style={styles.summaryRow}>
            <View style={styles.subtotalLeft}>
              <Text style={[styles.summaryLabel, fontStyle, { color: theme.muted }]}>
                Subtotal
              </Text>
              <TouchableOpacity
                onPress={() => setShowDiscountInput((v) => !v)}
                style={styles.discountToggle}
              >
                <Text style={[styles.discountLink, fontStyle, { color: theme.primary }]}>
                  {showDiscountInput ? '− Discount' : '+ Discount'}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.summaryVal, fontStyle, { color: theme.text }]}>
              {money(totals.subtotal)}
            </Text>
          </View>

          {showDiscountInput || totals.discount > 0 ? (
            <View style={styles.summaryRow}>
              <Text
                style={[styles.summaryLabel, fontStyle, styles.discountLabel, { color: theme.muted }]}
                numberOfLines={1}
              >
                {discountType === 'percent' && (Number(discountInput) || 0) > 0
                  ? showDiscountInput
                    ? `Discount (${Number(discountInput)}%: -${money(totals.discount)})`
                    : `Discount (${Number(discountInput)}%)`
                  : showDiscountInput && totals.discount > 0
                    ? `Discount (-${money(totals.discount)})`
                    : 'Discount'}
              </Text>
              {showDiscountInput ? (
                <View style={styles.discountControls}>
                  <Segmented
                    options={[
                      { label: '₹', value: 'amount' },
                      { label: '%', value: 'percent' },
                    ]}
                    value={discountType}
                    onChange={(val) => {
                      setDiscountType(val);
                      lastAppliedDiscountRef.current = 0;
                    }}
                    style={styles.discountSegmented}
                  />
                  <Input
                    compact
                    style={styles.discountInputWrap}
                    containerStyle={[
                      styles.discountInput,
                      { backgroundColor: theme.surface },
                    ]}
                    inputStyle={[styles.discountInputText, fontStyle]}
                    placeholder="0"
                    keyboardType="numeric"
                    value={discountInput}
                    onChangeText={setDiscountInput}
                    onBlur={handleApplyDiscount}
                    onSubmitEditing={handleApplyDiscount}
                  />
                </View>
              ) : (
                <Text style={[styles.summaryVal, fontStyle, { color: theme.primary }]}>
                  {`-${money(totals.discount)}`}
                </Text>
              )}
            </View>
          ) : null}

          {totals.gstTotal > 0 ? (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, fontStyle, { color: theme.muted }]}>
                GST
              </Text>
              <Text style={[styles.summaryVal, fontStyle, { color: theme.text }]}>
                {money(totals.gstTotal)}
              </Text>
            </View>
          ) : null}

          <View
            style={[styles.grandTotalRow, { borderTopColor: theme.border }]}
          >
            <Text style={[styles.grandTotalLabel, fontStyle, { color: theme.text }]}>
              Total
            </Text>
            <Text style={[styles.grandTotalVal, fontStyle, { color: theme.text }]}>
              {money(totals.total)}
            </Text>
          </View>

          {/* 4 Equal Payment Buttons */}
          <View style={styles.payMethodRow}>
            {PAYMENT_METHODS.map((pm) => {
              const active = paymentMethod === pm.key;
              return (
                <TouchableOpacity
                  key={pm.key}
                  style={[
                    styles.payMethodBtn,
                    {
                      backgroundColor: active ? theme.primary : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                    },
                  ]}
                  onPress={() => setPaymentMethod(pm.key)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.payMethodTxt,
                      fontStyle,
                      { color: active ? '#ffffff' : theme.text },
                    ]}
                    numberOfLines={1}
                  >
                    {pm.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Bottom Action Row: Hold / Draft + Pay */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[
                styles.draftBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                  opacity: saving ? 0.5 : 1,
                },
              ]}
              disabled={saving}
              onPress={() =>
                submitBill({
                  status: 'pending',
                  payType: 'Pending',
                  cashAmt: 0,
                  changeAmt: 0,
                })
              }
              activeOpacity={0.75}
            >
              <Text
                style={[styles.draftBtnTxt, fontStyle, { color: theme.text }]}
                numberOfLines={1}
              >
                Hold
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.payBtn,
                {
                  backgroundColor:
                    totals.total > 0
                      ? theme.primary
                      : theme.isDark
                        ? '#334155'
                        : '#9ca3af',
                  opacity: saving ? 0.7 : 1,
                },
              ]}
              disabled={saving}
              onPress={handlePayPress}
              activeOpacity={0.8}
            >
              <View style={styles.btnIconRow}>
                {!saving ? (
                  <Ionicons name="print-outline" size={15} color="#ffffff" />
                ) : null}
                <Text style={[styles.payBtnTxt, fontStyle]} numberOfLines={1}>
                  {saving ? 'Saving...' : `Pay ${money(totals.total)}`}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      {isWide ? (
        <View style={styles.splitContainer}>
          {renderCatalogSection()}
          {renderBillPanel()}
        </View>
      ) : (
        <View style={styles.mobileContainer}>
          {renderCatalogSection()}

          {/* Sticky Bottom Checkout Bar */}
          <View
            style={[
              styles.mobileCheckoutBar,
              {
                backgroundColor: theme.surface,
                borderTopColor: theme.border,
              },
            ]}
          >
            <View style={styles.mobileCheckoutInfo}>
              <Text
                style={[styles.mobileCheckoutMeta, fontStyle, { color: theme.muted }]}
                numberOfLines={1}
              >
                {itemCount} items
              </Text>
              <Text
                style={[styles.mobileCheckoutTotal, fontStyle, { color: theme.text }]}
                numberOfLines={1}
              >
                {money(totals.total)}
              </Text>
            </View>

            <View style={styles.mobileCheckoutActions}>
              <TouchableOpacity
                style={[
                  styles.mobileHoldBtn,
                  {
                    borderColor: theme.border,
                    backgroundColor: theme.surface,
                    opacity: saving ? 0.5 : 1,
                  },
                ]}
                disabled={saving}
                onPress={() => {
                  if (cart.length === 0) {
                    load();
                    setDraftsModal(true);
                  } else {
                    submitBill({
                      status: 'pending',
                      payType: 'Pending',
                      cashAmt: 0,
                      changeAmt: 0,
                    });
                  }
                }}
                activeOpacity={0.75}
              >
                <Text style={[styles.mobileHoldBtnTxt, fontStyle, { color: theme.text }]}>
                  Hold
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.mobileViewBillBtn,
                  { backgroundColor: theme.primary },
                ]}
                onPress={() => setBillModalOpen(true)}
                activeOpacity={0.8}
              >
                <View style={styles.btnIconRow}>
                  <Ionicons name="cart-outline" size={15} color="#ffffff" />
                  <Text style={[styles.mobileViewBillBtnTxt, fontStyle]}>
                    View Bill
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          <Modal
            open={billModalOpen}
            fullScreen
            bodyStyle={{ padding: 0, flexGrow: 1 }}
          >
            <View style={[styles.mobileBillModal, { backgroundColor: theme.surface }]}>
              {renderBillPanel()}
            </View>
          </Modal>
        </View>
      )}

      {/* Custom Line Item Modal */}
      <Modal
        open={showManual}
        title="Custom Item"
        onClose={() => setShowManual(false)}
        footer={
          <Button type="primary" onPress={addManualItem}>
            Add
          </Button>
        }
      >
        <Input
          label="Name *"
          placeholder="Item name"
          value={manualName}
          onChangeText={setManualName}
          style={{ marginBottom: 10 }}
        />

        <View style={styles.manualFieldRow}>
          <Input
            label="Qty"
            placeholder="1"
            keyboardType="numeric"
            value={manualQty}
            onChangeText={setManualQty}
            style={{ flex: 1 }}
          />
          <Input
            label="Price (₹)"
            placeholder="0"
            keyboardType="numeric"
            value={manualPrice}
            onChangeText={setManualPrice}
            style={{ flex: 1.4 }}
          />
          <Input
            label="GST %"
            placeholder="0%"
            value={manualGst}
            onChangeText={setManualGst}
            style={{ flex: 1 }}
          />
        </View>
      </Modal>

      {/* Customer Picker Modal */}
      <Modal
        open={custModal}
        title={
          <View style={styles.custModalHeader}>
            <Text style={[styles.custModalTitle, { color: theme.text }]}>
              Customer
            </Text>
            <TouchableOpacity
              style={[
                styles.newCustBtn,
                {
                  backgroundColor: subtleTint,
                  borderColor: theme.primary,
                },
              ]}
              onPress={() => {
                setCustModal(false);
                openNewCustomerModal();
              }}
              activeOpacity={0.75}
            >
              <Ionicons name="person-add-outline" size={14} color={theme.primary} />
              <Text style={[styles.newCustBtnTxt, fontStyle, { color: theme.primary }]}>
                New
              </Text>
            </TouchableOpacity>
          </View>
        }
        onClose={() => setCustModal(false)}
      >
        <Input
          prefix={<Ionicons name="search-outline" size={16} color={theme.muted} />}
          placeholder="Search..."
          value={custSearch}
          onChangeText={setCustSearch}
          style={{ marginBottom: 10 }}
        />
        <TouchableOpacity
          style={[
            styles.modalItem,
            {
              borderColor: !customer ? theme.primary : theme.border,
              backgroundColor: !customer ? subtleTint : theme.bg,
            },
          ]}
          onPress={() => {
            setCustomer(null);
            setCustModal(false);
            message.info('Customer: Walk-in');
          }}
        >
          <Text style={[styles.modalItemTitle, { color: theme.text }]}>
            Walk-in
          </Text>
        </TouchableOpacity>
        <FlatList
          data={filteredCustomers}
          keyExtractor={(c) => c.id}
          style={{ maxHeight: 300 }}
          renderItem={({ item }) => {
            const active = customer?.id === item.id;
            return (
              <TouchableOpacity
                style={[
                  styles.modalItem,
                  {
                    borderColor: active ? theme.primary : theme.border,
                    backgroundColor: active ? subtleTint : theme.bg,
                  },
                ]}
                onPress={() => {
                  setCustomer(item);
                  setCustModal(false);
                  message.info('Customer: ' + item.name);
                }}
              >
                <Text style={[styles.modalItemTitle, { color: theme.text }]}>
                  {item.name}
                </Text>
                <Text style={[styles.modalItemSub, { color: theme.muted }]}>
                  {[item.phone, item.address].filter(Boolean).join(' • ') ||
                    'No details'}
                </Text>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <Empty description="No customers found" />
          }
        />
      </Modal>

      {/* Quick New Customer Modal */}
      <Modal
        open={newCustModal}
        title="New Customer"
        onClose={() => setNewCustModal(false)}
        width={460}
        footer={
          <View style={styles.newCustFooter}>
            <Button
              onPress={() => setNewCustModal(false)}
              disabled={savingCust}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              loading={savingCust}
              onPress={handleSaveNewCustomer}
            >
              {savingCust ? 'Saving...' : 'Save'}
            </Button>
          </View>
        }
      >
        <View style={styles.newCustForm}>
          <Input
            label="Name *"
            placeholder="Full name"
            value={newCustName}
            onChangeText={setNewCustName}
          />
          <Input
            label="Phone"
            placeholder="+91 98765 43210"
            value={newCustPhone}
            onChangeText={setNewCustPhone}
            keyboardType="phone-pad"
          />
          <Input
            label="GSTIN"
            placeholder={gstinPlaceholder()}
            value={newCustGstin}
            onChangeText={setNewCustGstin}
            autoCapitalize="characters"
          />
          <Input
            label="Address"
            placeholder="Address"
            value={newCustAddress}
            onChangeText={setNewCustAddress}
            multiline
            numberOfLines={3}
          />
        </View>
      </Modal>

      {/* Saved / Hold Drafts Modal */}
      <Modal
        open={draftsModal}
        title={`Saved (${drafts.length})`}
        onClose={() => setDraftsModal(false)}
      >
        <FlatList
          data={drafts}
          keyExtractor={(d) => d.id}
          style={{ maxHeight: 340 }}
          renderItem={({ item }) => (
            <View
              style={[
                styles.draftRowCard,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
            >
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[styles.modalItemTitle, { color: theme.text }]}>
                  {item.bill_no || 'Draft'} •{' '}
                  {item.customer_name || 'Walk-in'}
                </Text>
                <Text style={[styles.modalItemSub, { color: theme.muted }]}>
                  {money(item.total)} • {formatRelative(item.created_at)}
                </Text>
              </View>

              <Button
                type="primary"
                size="small"
                onPress={() => handleResumeDraft(item)}
              >
                Resume
              </Button>

              <Button
                size="small"
                onPress={() => handleDeleteDraft(item.id)}
              >
                <Ionicons name="close" size={14} color={theme.muted} />
              </Button>
            </View>
          )}
          ListEmptyComponent={
            <Empty description="No saved bills" />
          }
        />
      </Modal>

      {/* Cash Tender Modal */}
      <Modal
        open={tenderModal}
        title="Cash Tender"
        onClose={() => setTenderModal(false)}
        footer={
          <View style={styles.modalFooterRow}>
            <Button
              type="default"
              disabled={saving}
              onPress={() => setTenderModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              loading={saving}
              disabled={cashGivenNum < totals.total}
              icon={<Ionicons name="checkmark-circle-outline" size={16} color="#ffffff" />}
              onPress={() =>
                submitBill({
                  status: 'paid',
                  payType: 'Cash',
                  cashAmt: cashGivenNum,
                  changeAmt: changeGiven,
                })
              }
            >
              {saving ? 'Saving...' : `Pay ${money(totals.total)}`}
            </Button>
          </View>
        }
      >
        <View style={styles.tenderContent}>
          {/* 1. Top Bill Summary Card */}
          <View
            style={[
              styles.tenderSummaryCard,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
          >
            <View style={styles.tenderSummaryLeft}>
              <Text style={[styles.tenderBillableLabel, { color: theme.muted }]}>
                TOTAL
              </Text>
              <Text style={[styles.tenderBillableVal, { color: theme.text }]}>
                {money(totals.total)}
              </Text>
            </View>
            <View style={styles.tenderSummaryRight}>
              <Tag>{`${totalQty} items`}</Tag>
              <Text
                style={[styles.tenderSummaryMeta, { color: theme.muted }]}
                numberOfLines={1}
              >
                {customer?.name || 'Walk-in'}
              </Text>
            </View>
          </View>

          {/* 2. Cash Received Input */}
          <Input
            label="Cash Received"
            prefix="₹"
            keyboardType="numeric"
            placeholder="0"
            value={cashGiven}
            onChangeText={setCashGiven}
            inputStyle={styles.tenderInputText}
            suffix={
              cashGiven !== '' ? (
                <TouchableOpacity
                  onPress={() => setCashGiven('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.tenderClearBtn}
                >
                  <Text style={[styles.tenderClearTxt, { color: theme.muted }]}>
                    Clear
                  </Text>
                </TouchableOpacity>
              ) : null
            }
          />

          {/* 3. Smart Quick-Cash Chips */}
          <View style={styles.quickCashRow}>
            {quickCashOptions.map((chip) => {
              const isSelected = cashGiven !== '' && Number(cashGiven) === chip.value;
              return (
                <TouchableOpacity
                  key={chip.key}
                  onPress={() => setCashGiven(String(chip.value))}
                  activeOpacity={0.75}
                  style={[
                    styles.quickCashChip,
                    {
                      backgroundColor: isSelected ? theme.primaryLight : theme.surface,
                      borderColor: isSelected ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.quickCashTxt,
                      { color: isSelected ? theme.primary : theme.text },
                    ]}
                  >
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 4. Live Change / Balance Banner */}
          {cashGivenNum >= totals.total ? (
            <View style={[styles.tenderBanner, styles.tenderBannerSuccess]}>
              <View style={styles.tenderBannerLeft}>
                <Ionicons name="checkmark-circle" size={20} color="#15803d" />
                <Text style={[styles.tenderBannerLabel, { color: '#15803d' }]}>
                  Change
                </Text>
              </View>
              <Text style={styles.tenderChangeVal}>{money(changeGiven)}</Text>
            </View>
          ) : cashGivenNum > 0 && cashGivenNum < totals.total ? (
            <View style={[styles.tenderBanner, styles.tenderBannerError]}>
              <View style={styles.tenderBannerLeft}>
                <Ionicons name="alert-circle" size={20} color="#b91c1c" />
                <Text style={[styles.tenderBannerLabel, { color: '#b91c1c' }]}>
                  {`Short by ${money(totals.total - cashGivenNum)}`}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Split Payment Modal */}
      <Modal
        open={splitModal}
        title="Split Payment"
        onClose={() => setSplitModal(false)}
        footer={
          <View style={styles.modalFooterRow}>
            <Button
              type="default"
              disabled={saving}
              onPress={() => setSplitModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              loading={saving}
              disabled={splitSum !== totals.total || saving}
              icon={<Ionicons name="checkmark-circle-outline" size={16} color="#ffffff" />}
              onPress={handleConfirmSplitPayment}
            >
              {saving ? 'Saving...' : 'Confirm Pay'}
            </Button>
          </View>
        }
      >
        <View style={styles.tenderContent}>
          {/* Top Summary Card */}
          <View
            style={[
              styles.tenderSummaryCard,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
          >
            <View style={styles.tenderSummaryLeft}>
              <Text style={[styles.tenderBillableLabel, { color: theme.muted }]}>
                TOTAL
              </Text>
              <Text style={[styles.tenderBillableVal, { color: theme.text }]}>
                {money(totals.total)}
              </Text>
            </View>
            <View style={styles.tenderSummaryRight}>
              <Tag>{`${totalQty} items`}</Tag>
              <Text
                style={[styles.tenderSummaryMeta, { color: theme.muted }]}
                numberOfLines={1}
              >
                {customer?.name || 'Walk-in'}
              </Text>
            </View>
          </View>

          {/* 3 Split Payment Inputs */}
          {[
            {
              key: 'cash',
              label: 'Cash',
              icon: 'cash-outline',
              value: splitCash,
              setter: setSplitCash,
              otherSum: splitUpiNum + splitCardNum,
            },
            {
              key: 'upi',
              label: 'UPI',
              icon: 'phone-portrait-outline',
              value: splitUpi,
              setter: setSplitUpi,
              otherSum: splitCashNum + splitCardNum,
            },
            {
              key: 'card',
              label: 'Card',
              icon: 'card-outline',
              value: splitCard,
              setter: setSplitCard,
              otherSum: splitCashNum + splitUpiNum,
            },
          ].map((field) => (
            <Input
              key={field.key}
              label={field.label}
              keyboardType="numeric"
              placeholder="0"
              value={field.value}
              onChangeText={field.setter}
              inputStyle={styles.splitInputText}
              prefix={
                <View style={styles.splitPrefixRow}>
                  <Ionicons name={field.icon} size={16} color={theme.muted} />
                  <Text style={[styles.splitPrefixCurrency, { color: theme.muted }]}>
                    ₹
                  </Text>
                </View>
              }
              suffix={
                <TouchableOpacity
                  onPress={() => {
                    const rem = Math.max(
                      0,
                      Number((totals.total - field.otherSum).toFixed(2))
                    );
                    field.setter(String(rem));
                  }}
                  activeOpacity={0.75}
                  style={[
                    styles.splitFillBtn,
                    {
                      backgroundColor: subtleTint,
                      borderColor: theme.primary,
                    },
                  ]}
                >
                  <Text style={[styles.splitFillTxt, { color: theme.primary }]}>
                    Fill
                  </Text>
                </TouchableOpacity>
              }
            />
          ))}

          {/* Live Balance Banner */}
          {splitSum === totals.total ? (
            <View style={[styles.tenderBanner, styles.tenderBannerSuccess]}>
              <View style={styles.tenderBannerLeft}>
                <Ionicons name="checkmark-circle" size={20} color="#15803d" />
                <Text style={[styles.tenderBannerLabel, { color: '#15803d' }]}>
                  Balanced
                </Text>
              </View>
            </View>
          ) : splitSum < totals.total ? (
            <View style={[styles.tenderBanner, styles.tenderBannerWarning]}>
              <View style={styles.tenderBannerLeft}>
                <Ionicons name="alert-circle" size={20} color="#b45309" />
                <Text style={[styles.tenderBannerLabel, { color: '#b45309' }]}>
                  {'Remaining: ' + money(totals.total - splitSum)}
                </Text>
              </View>
            </View>
          ) : (
            <View style={[styles.tenderBanner, styles.tenderBannerError]}>
              <View style={styles.tenderBannerLeft}>
                <Ionicons name="alert-circle" size={20} color="#b91c1c" />
                <Text style={[styles.tenderBannerLabel, { color: '#b91c1c' }]}>
                  {'Exceeds total by ' + money(splitSum - totals.total)}
                </Text>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  splitContainer: { flex: 1, flexDirection: 'row' },

  // Mobile layout & sticky checkout bar
  mobileContainer: { flex: 1 },
  mobileCheckoutBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  mobileCheckoutInfo: {
    flex: 1,
    minWidth: 0,
  },
  mobileCheckoutMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  mobileCheckoutTotal: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 1,
  },
  mobileCheckoutActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 8,
  },
  mobileHoldBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileHoldBtnTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  mobileViewBillBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileViewBillBtnTxt: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  mobileBillModal: {
    flex: 1,
    width: '100%',
  },

  // Center Catalog
  catalogPane: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderBottomWidth: 1,
  },
  searchWrap: {
    flex: 1,
    width: undefined,
  },
  searchContainer: {
    height: 40,
    minHeight: 40,
    borderRadius: 8,
    paddingLeft: 10,
    paddingRight: 6,
  },
  searchSuffixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  searchInput: {
    fontSize: 13,
    paddingVertical: 0,
  },
  searchClearBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  inlineCustomBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 4,
  },
  inlineCustomTxt: { fontSize: 12, fontWeight: '600' },
  gstSegGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    padding: 3,
    gap: 2,
  },
  gstSegPill: {
    paddingHorizontal: 10,
    height: '100%',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gstSegTxt: { fontSize: 12, fontWeight: '600' },

  // Category strip
  catStripWrap: {
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  catScroll: {
    flexGrow: 0,
  },
  catRow: {
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 12,
  },
  catEmojiBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catEmoji: { fontSize: 13 },
  catPillTxt: { fontSize: 12, fontWeight: '600' },

  // Product Grid
  gridScrollContent: {
    padding: 12,
    paddingBottom: 24,
  },
  itemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  gridCell: {
    padding: 5,
  },
  itemCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
  },
  itemCardTop: {
    height: 118,
    borderRadius: 6,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  btnIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  qtyBadgeTxt: { color: '#ffffff', fontSize: 11, fontWeight: '600' },
  itemName: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 15,
    minHeight: 30,
    marginTop: 8,
  },
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
    paddingTop: 6,
    gap: 4,
  },
  itemPrice: { fontSize: 13, fontWeight: '600', flexShrink: 0 },
  itemMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  itemMetaTag: { fontSize: 11, fontWeight: '500', flexShrink: 1, minWidth: 0 },
  itemStockTxt: { fontSize: 10, fontWeight: '600', flexShrink: 0 },

  // Right Bill Panel
  billPanel: {
    flexDirection: 'column',
  },
  billHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  billHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 8,
  },
  billTitle: { fontSize: 15, fontWeight: '700' },
  billHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  headerActionTxt: { fontSize: 12, fontWeight: '600' },
  headerCountBadge: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  headerCountTxt: { color: '#ffffff', fontSize: 10, fontWeight: '600' },

  // Customer selector
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  newCustBtn: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    gap: 5,
  },
  newCustBtnTxt: {
    fontSize: 12,
    fontWeight: '600',
  },
  custModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingRight: 8,
  },
  custModalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  newCustForm: {
    gap: 12,
  },
  newCustFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  customerSelectorBtn: {
    flex: 1,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    gap: 8,
  },
  customerSelectorLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customerSelectorTxt: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },

  // Itemized Table
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  thText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  billItemsScroll: {
    flex: 1,
    paddingHorizontal: 12,
  },
  emptyCartBox: {
    paddingVertical: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyCartEmoji: { fontSize: 34 },
  emptyCartTxt: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  cartItemName: { fontSize: 13, fontWeight: '600' },
  cartItemSub: { fontSize: 11, marginTop: 2 },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    width: 84,
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    height: 28,
  },
  qtyBtn: {
    width: 24,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnTxt: { fontSize: 15, fontWeight: '600' },
  qtyNum: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    includeFontPadding: false,
  },
  cartLineTotal: {
    width: 76,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 0,
  },
  removeBtn: {
    width: 20,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  removeBtnTxt: { fontSize: 16, fontWeight: '600' },

  // Bill Footer
  billFooter: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subtotalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryLabel: { fontSize: 12, fontWeight: '500' },
  summaryVal: { fontSize: 12, fontWeight: '600' },
  discountToggle: { paddingVertical: 1 },
  discountLink: {
    fontSize: 12,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  discountLabel: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  discountControls: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
  },
  discountSegmented: {
    borderRadius: 6,
    padding: 2,
  },
  discountInputWrap: {
    width: 78,
  },
  discountInput: {
    height: 28,
    minHeight: 28,
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  discountInputText: {
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 0,
  },
  grandTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  grandTotalLabel: { fontSize: 15, fontWeight: '600' },
  grandTotalVal: { fontSize: 15, fontWeight: '600' },

  payMethodRow: {
    flexDirection: 'row',
    gap: 6,
  },
  payMethodBtn: {
    flex: 1,
    minWidth: 0,
    height: 36,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  payMethodTxt: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4 },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  draftBtn: {
    flex: 0.36,
    height: 40,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtnTxt: { fontSize: 13, fontWeight: '600' },
  payBtn: {
    flex: 0.64,
    height: 40,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnTxt: { color: '#ffffff', fontSize: 13, fontWeight: '600' },

  // Modals
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalClose: { fontSize: 18, fontWeight: '600', padding: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 13,
  },
  manualFieldRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalItem: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  modalItemTitle: { fontSize: 14, fontWeight: '600' },
  modalItemSub: { fontSize: 12, marginTop: 2 },
  emptyModalTxt: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 13,
  },
  draftRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    gap: 8,
  },
  resumeBtn: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  resumeBtnTxt: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
  delDraftBtn: {
    borderWidth: 1,
    borderRadius: 8,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tenderContent: {
    gap: 14,
  },
  tenderSummaryCard: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  tenderSummaryLeft: {
    flexShrink: 0,
  },
  tenderBillableLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tenderBillableVal: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 2,
  },
  modalFooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    width: '100%',
  },
  tenderSummaryRight: {
    alignItems: 'flex-end',
    flexShrink: 1,
    minWidth: 0,
    gap: 6,
  },
  tenderSummaryMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  tenderInputText: {
    fontSize: 20,
    fontWeight: '600',
  },
  tenderClearBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tenderClearTxt: {
    fontSize: 12,
    fontWeight: '600',
  },
  quickCashRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickCashChip: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickCashTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  tenderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 10,
  },
  tenderBannerSuccess: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  tenderBannerError: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  tenderBannerWarning: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  splitPrefixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  splitPrefixCurrency: {
    fontSize: 14,
    fontWeight: '600',
  },
  splitInputText: {
    fontSize: 16,
    fontWeight: '600',
  },
  splitFillBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  splitFillTxt: {
    fontSize: 12,
    fontWeight: '600',
  },
  tenderBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
    minWidth: 0,
  },
  tenderBannerLabel: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  tenderChangeVal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#15803d',
  },
});
