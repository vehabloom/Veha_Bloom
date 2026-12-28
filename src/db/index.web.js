import { uid } from '../utils';
import {
  SEED_ITEMS,
  SEED_CUSTOMERS,
  SEED_CATEGORIES,
  CATEGORIES,
  NURSERY_CATEGORIES,
  FANCY_CATEGORIES,
} from '../config/seedData';
import {
  normalizeTags,
  prepareBillAndItems,
  computeDashboardStatsFromData,
  buildCsvString,
} from './helpers';

export {
  SEED_ITEMS,
  SEED_CUSTOMERS,
  SEED_CATEGORIES,
  CATEGORIES,
  NURSERY_CATEGORIES,
  FANCY_CATEGORIES,
};

const NAMESPACE = 'veha_db_v1';
const VALID_TABLES = ['customers', 'items', 'bills', 'bill_items'];

function readTable(table) {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${NAMESPACE}:${table}`);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function writeTable(table, rows) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(`${NAMESPACE}:${table}`, JSON.stringify(rows));
}

function readMetaMap() {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${NAMESPACE}:sync_meta`);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function writeMetaMap(map) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(`${NAMESPACE}:sync_meta`, JSON.stringify(map));
}

function formatItem(it) {
  return {
    ...it,
    segment: it.segment || 'Nursery',
    image_url: it.image_url || '',
    price: Number(it.price) || 0,
    stock: it.stock != null ? Number(it.stock) : 25,
    min_stock: it.min_stock != null ? Number(it.min_stock) : 5,
    tags: normalizeTags(it.tags),
  };
}

export async function initDb() {
  const seeded = await getMeta('seeded_v1');
  const existingItems = readTable('items');
  if (!seeded && existingItems.length === 0) {
    const now = Date.now();
    writeTable(
      'items',
      SEED_ITEMS.map((it) => ({
        ...it,
        segment: it.segment || 'Nursery',
        image_url: it.image_url || '',
        stock: it.stock != null ? Number(it.stock) : 25,
        min_stock: it.min_stock != null ? Number(it.min_stock) : 5,
        tags: normalizeTags(it.tags),
        updated_at: now,
        synced: 0,
      }))
    );
    const existingCustomers = readTable('customers');
    if (existingCustomers.length === 0) {
      writeTable(
        'customers',
        SEED_CUSTOMERS.map((c) => ({
          ...c,
          updated_at: now,
          synced: 0,
        }))
      );
    }
    if (!localStorage.getItem(`${NAMESPACE}:bills`)) writeTable('bills', []);
    if (!localStorage.getItem(`${NAMESPACE}:bill_items`)) writeTable('bill_items', []);
    if (!localStorage.getItem(`${NAMESPACE}:stock_entries`)) writeTable('stock_entries', []);
    await setMeta('seeded_v1', '1');
  } else if (existingItems.length > 0) {
    const seedById = new Map(SEED_ITEMS.map((it) => [it.id, it]));
    let changed = false;
    const updatedItems = existingItems.map((it) => {
      const seed = seedById.get(it.id);
      const nextSegment = it.segment || seed?.segment || 'Nursery';
      const nextImageUrl = it.image_url || seed?.image_url || '';
      const nextStock = it.stock === undefined || it.stock === null ? 25 : Number(it.stock);
      const nextMinStock = it.min_stock === undefined || it.min_stock === null ? 5 : Number(it.min_stock);
      if (
        nextSegment !== it.segment ||
        nextImageUrl !== it.image_url ||
        nextStock !== it.stock ||
        nextMinStock !== it.min_stock
      ) {
        changed = true;
        return {
          ...it,
          segment: nextSegment,
          image_url: nextImageUrl,
          stock: nextStock,
          min_stock: nextMinStock,
        };
      }
      return it;
    });
    const hasFancy = updatedItems.some((it) => it.segment === 'Fancy');
    if (!hasFancy) {
      const now = Date.now();
      const existingIds = new Set(updatedItems.map((it) => it.id));
      const missingFancy = SEED_ITEMS.filter(
        (it) => it.segment === 'Fancy' && !existingIds.has(it.id)
      ).map((it) => ({
        ...it,
        stock: it.stock != null ? Number(it.stock) : 25,
        min_stock: it.min_stock != null ? Number(it.min_stock) : 5,
        tags: normalizeTags(it.tags),
        updated_at: now,
        synced: 0,
      }));
      if (missingFancy.length > 0) {
        updatedItems.push(...missingFancy);
        changed = true;
      }
    }
    if (changed) {
      writeTable('items', updatedItems);
    }
    if (typeof localStorage !== 'undefined' && !localStorage.getItem(`${NAMESPACE}:stock_entries`)) {
      writeTable('stock_entries', []);
    }
  }

  const existingCategories = readTable('categories');
  if (existingCategories.length === 0) {
    const now = Date.now();
    writeTable(
      'categories',
      SEED_CATEGORIES.map((cat) => ({
        ...cat,
        segment: cat.segment || 'Nursery',
        icon: cat.icon || '',
        updated_at: now,
        synced: 0,
      }))
    );
  }
}

// ---------- customers ----------
export async function listCustomers(search = '') {
  const q = String(search || '').trim().toLowerCase();
  const list = readTable('customers');
  const filtered = q
    ? list.filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.gstin || '').toLowerCase().includes(q)
      )
    : list;
  return [...filtered].sort((a, b) =>
    (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })
  );
}

export async function getCustomer(id) {
  return readTable('customers').find((c) => c.id === id) || null;
}

export async function upsertCustomer(c) {
  const now = Date.now();
  const list = readTable('customers');
  const id = c.id || uid();
  const record = {
    id,
    name: String(c.name || '').trim(),
    phone: c.phone || '',
    address: c.address || '',
    gstin: c.gstin || '',
    updated_at: now,
    synced: 0,
  };
  const idx = list.findIndex((r) => r.id === id);
  if (idx >= 0) list[idx] = record;
  else list.push(record);
  writeTable('customers', list);
  return record;
}

export const saveCustomer = upsertCustomer;

export async function deleteCustomer(id) {
  const list = readTable('customers').filter((c) => c.id !== id);
  writeTable('customers', list);
}

// ---------- items ----------
export async function listItems(search = '', category = '', segment = '') {
  const q = String(search || '').trim().toLowerCase();
  const cat = String(category || '').trim();
  const seg = String(segment || '').trim();
  const list = readTable('items').map(formatItem);
  const filtered = list.filter((it) => {
    if (seg && seg !== 'All' && (it.segment || 'Nursery') !== seg) return false;
    if (cat && cat !== 'All' && it.category !== cat) return false;
    if (!q) return true;
    const tagStr = normalizeTags(it.tags).join(' ').toLowerCase();
    return (
      (it.name || '').toLowerCase().includes(q) ||
      (it.category || '').toLowerCase().includes(q) ||
      tagStr.includes(q)
    );
  });
  return filtered.sort((a, b) =>
    (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })
  );
}

export async function upsertItem(item) {
  const now = Date.now();
  const list = readTable('items');
  const id = item.id || uid();
  const record = {
    id,
    name: String(item.name || '').trim(),
    category: item.category || '',
    segment: item.segment || 'Nursery',
    image_url: item.image_url || '',
    price: Number(item.price) || 0,
    unit: item.unit || 'each',
    gst: item.gst != null ? String(item.gst) : '0%',
    emoji: item.emoji || '',
    tags: normalizeTags(item.tags),
    stock: item.stock != null ? Number(item.stock) : 25,
    min_stock: item.min_stock != null ? Number(item.min_stock) : 5,
    updated_at: now,
    synced: 0,
  };
  const idx = list.findIndex((r) => r.id === id);
  if (idx >= 0) list[idx] = record;
  else list.push(record);
  writeTable('items', list);
  return record;
}

export const saveItem = upsertItem;

export async function deleteItem(id) {
  const list = readTable('items').filter((it) => it.id !== id);
  writeTable('items', list);
}

// ---------- categories ----------
export async function listCategories(search = '', segment = '') {
  const q = String(search || '').trim().toLowerCase();
  const seg = String(segment || '').trim();
  const list = readTable('categories');
  const filtered = list.filter((cat) => {
    if (seg && seg !== 'All' && (cat.segment || 'Nursery') !== seg) return false;
    if (!q) return true;
    return (cat.name || '').toLowerCase().includes(q);
  });
  return [...filtered].sort((a, b) =>
    (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })
  );
}

export async function upsertCategory(cat) {
  const now = Date.now();
  const list = readTable('categories');
  const id = cat.id || uid();
  const record = {
    id,
    name: String(cat.name || '').trim(),
    segment: cat.segment || 'Nursery',
    icon: cat.icon || '',
    updated_at: now,
    synced: 0,
  };
  const idx = list.findIndex((r) => r.id === id);
  if (idx >= 0) list[idx] = record;
  else list.push(record);
  writeTable('categories', list);
  return record;
}

export async function deleteCategory(id) {
  const list = readTable('categories').filter((c) => c.id !== id);
  writeTable('categories', list);
}

// ---------- stock_entries ----------
export async function addStockEntry({ item_id, type, qty, note = '' }) {
  const now = Date.now();
  const qtyNum = Number(qty) || 0;
  const items = readTable('items');
  const idx = items.findIndex((it) => it.id === item_id);
  if (idx === -1) {
    throw new Error(`Item not found: ${item_id}`);
  }
  const current = items[idx];
  const prev_stock = current.stock != null ? Number(current.stock) : 25;
  let new_stock = prev_stock;
  if (type === 'in') {
    new_stock = prev_stock + qtyNum;
  } else if (type === 'out') {
    new_stock = Math.max(0, prev_stock - qtyNum);
  } else if (type === 'adjust') {
    new_stock = Math.max(0, qtyNum);
  } else {
    throw new Error(`Invalid stock entry type: ${type}`);
  }

  const updatedItem = {
    ...current,
    stock: new_stock,
    updated_at: now,
    synced: 0,
  };
  items[idx] = updatedItem;
  writeTable('items', items);

  const entry = {
    id: uid(),
    item_id: current.id,
    item_name: current.name || '',
    type,
    qty: qtyNum,
    prev_stock,
    new_stock,
    note: note != null ? String(note) : '',
    created_at: now,
  };
  const entries = readTable('stock_entries');
  entries.push(entry);
  writeTable('stock_entries', entries);

  return { item: formatItem(updatedItem), entry };
}

export async function listStockEntries(limit = 50) {
  const lim = Math.max(1, Number(limit) || 50);
  return readTable('stock_entries')
    .sort((a, b) => (b.created_at || 0) - (a.created_at || 0))
    .slice(0, lim);
}

// ---------- bills ----------
export async function createBill(billData, items) {
  const { billRecord, normalizedItems } = prepareBillAndItems(billData, items);
  const record = {
    ...billRecord,
    split_details: (billData && billData.split_details) || null,
  };
  const bills = readTable('bills');
  bills.push(record);
  writeTable('bills', bills);

  const billItems = readTable('bill_items');
  billItems.push(...normalizedItems);
  writeTable('bill_items', billItems);

  if (billRecord.status === 'paid') {
    const qtyByItemId = new Map();
    for (const bi of normalizedItems) {
      if (!bi.item_id) continue;
      qtyByItemId.set(
        bi.item_id,
        (qtyByItemId.get(bi.item_id) || 0) + (Number(bi.qty) || 0)
      );
    }
    if (qtyByItemId.size > 0) {
      const allItems = readTable('items');
      let changed = false;
      const nextItems = allItems.map((it) => {
        const deduct = qtyByItemId.get(it.id);
        if (!deduct) return it;
        changed = true;
        const curStock = it.stock != null ? Number(it.stock) : 25;
        return {
          ...it,
          stock: Math.max(0, curStock - deduct),
          updated_at: billRecord.updated_at,
          synced: 0,
        };
      });
      if (changed) {
        writeTable('items', nextItems);
      }
    }
  }

  return record;
}

export async function updateBillStatus(id, status) {
  const bills = readTable('bills');
  const idx = bills.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  bills[idx] = {
    ...bills[idx],
    status,
    updated_at: Date.now(),
    synced: 0,
  };
  writeTable('bills', bills);
  return bills[idx];
}

export async function listBills(search = '', filters = {}) {
  const q = String(search || '').trim().toLowerCase();
  const bills = readTable('bills');
  const filtered = bills.filter((b) => {
    if (q) {
      const hit =
        (b.customer_name || '').toLowerCase().includes(q) ||
        (b.bill_no || '').toLowerCase().includes(q) ||
        (b.id || '').toLowerCase().includes(q) ||
        (b.table_no || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (filters && filters.status && filters.status !== 'all' && b.status !== filters.status) {
      return false;
    }
    if (
      filters &&
      filters.order_type &&
      filters.order_type !== 'all' &&
      b.order_type !== filters.order_type
    ) {
      return false;
    }
    if (
      filters &&
      filters.payment_type &&
      filters.payment_type !== 'all' &&
      b.payment_type !== filters.payment_type
    ) {
      return false;
    }
    if (filters && filters.from && (b.created_at || 0) < Number(filters.from)) {
      return false;
    }
    if (filters && filters.to && (b.created_at || 0) > Number(filters.to)) {
      return false;
    }
    return true;
  });
  return filtered.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
}

export async function getBillWithItems(id) {
  const bill = readTable('bills').find((b) => b.id === id) || null;
  const items = readTable('bill_items').filter((bi) => bi.bill_id === id);
  return { bill, items };
}

export const getBill = getBillWithItems;

export async function deleteBill(id) {
  writeTable('bill_items', readTable('bill_items').filter((bi) => bi.bill_id !== id));
  writeTable('bills', readTable('bills').filter((b) => b.id !== id));
}

// ---------- dashboard ----------
export async function getDashboardStats() {
  return computeDashboardStatsFromData({
    customers: readTable('customers'),
    items: readTable('items'),
    bills: readTable('bills'),
  });
}

// ---------- sync helpers ----------
export async function getAllForSync() {
  return {
    customers: readTable('customers').filter((r) => !r.synced),
    items: readTable('items').filter((r) => !r.synced).map(formatItem),
    bills: readTable('bills').filter((r) => !r.synced),
    bill_items: readTable('bill_items').filter((r) => !r.synced),
  };
}

export async function applyRemoteRows(table, rows = []) {
  if (!VALID_TABLES.includes(table) || !rows.length) return;
  const list = readTable(table);
  const byId = new Map(list.map((r) => [r.id, r]));

  for (const r of rows) {
    if (!r || !r.id) continue;
    const local = byId.get(r.id);
    if (local && (r.updated_at || 0) <= (local.updated_at || 0)) continue;

    if (table === 'items') {
      byId.set(r.id, {
        ...r,
        segment: r.segment || 'Nursery',
        image_url: r.image_url || '',
        price: Number(r.price) || 0,
        stock: r.stock != null ? Number(r.stock) : 25,
        min_stock: r.min_stock != null ? Number(r.min_stock) : 5,
        tags: normalizeTags(r.tags),
        synced: 1,
      });
    } else {
      byId.set(r.id, { ...r, synced: 1 });
    }
  }
  writeTable(table, Array.from(byId.values()));
}

export async function markSynced(table, ids = []) {
  if (!VALID_TABLES.includes(table) || !ids.length) return;
  const idSet = new Set(ids);
  const list = readTable(table).map((r) => (idSet.has(r.id) ? { ...r, synced: 1 } : r));
  writeTable(table, list);
}

// ---------- sync meta ----------
export async function getMeta(key) {
  const map = readMetaMap();
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
}

export async function setMeta(key, val) {
  const map = readMetaMap();
  map[key] = String(val);
  writeMetaMap(map);
}

export const getSyncMeta = getMeta;
export const setSyncMeta = setMeta;

export async function getLastSync() {
  const v = await getMeta('last_sync');
  return v ? Number(v) : 0;
}

export async function setLastSync(v) {
  await setMeta('last_sync', v);
}

export async function resetLocalDb() {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(`${NAMESPACE}:customers`);
    localStorage.removeItem(`${NAMESPACE}:items`);
    localStorage.removeItem(`${NAMESPACE}:bills`);
    localStorage.removeItem(`${NAMESPACE}:bill_items`);
    localStorage.removeItem(`${NAMESPACE}:stock_entries`);
    localStorage.removeItem(`${NAMESPACE}:categories`);
    localStorage.removeItem(`${NAMESPACE}:sync_meta`);
  }
  await initDb();
}

export async function buildBackupCsv() {
  const customers = await listCustomers();
  const items = await listItems();
  const bills = await listBills();
  const billItems = readTable('bill_items');
  return buildCsvString({ customers, items, bills, billItems });
}
