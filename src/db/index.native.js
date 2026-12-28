import * as SQLite from 'expo-sqlite';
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
  serializeTags,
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

let dbPromise = null;
export function getDb() {
  if (!dbPromise) dbPromise = SQLite.openDatabaseAsync('veha.db');
  return dbPromise;
}

const MIGRATIONS = [
  'ALTER TABLE customers ADD COLUMN address TEXT DEFAULT ""',
  'ALTER TABLE customers ADD COLUMN gstin TEXT DEFAULT ""',
  'ALTER TABLE items ADD COLUMN category TEXT DEFAULT ""',
  'ALTER TABLE items ADD COLUMN unit TEXT DEFAULT "each"',
  'ALTER TABLE items ADD COLUMN gst TEXT DEFAULT "0%"',
  'ALTER TABLE items ADD COLUMN emoji TEXT DEFAULT ""',
  'ALTER TABLE items ADD COLUMN tags TEXT DEFAULT "[]"',
  'ALTER TABLE items ADD COLUMN segment TEXT DEFAULT "Nursery"',
  'ALTER TABLE items ADD COLUMN image_url TEXT DEFAULT ""',
  'ALTER TABLE items ADD COLUMN stock REAL NOT NULL DEFAULT 25',
  'ALTER TABLE items ADD COLUMN min_stock REAL NOT NULL DEFAULT 5',
  'ALTER TABLE bills ADD COLUMN bill_no TEXT DEFAULT ""',
  'ALTER TABLE bills ADD COLUMN order_type TEXT DEFAULT "takeaway"',
  'ALTER TABLE bills ADD COLUMN table_no TEXT DEFAULT ""',
  'ALTER TABLE bills ADD COLUMN subtotal REAL NOT NULL DEFAULT 0',
  'ALTER TABLE bills ADD COLUMN discount REAL NOT NULL DEFAULT 0',
  'ALTER TABLE bills ADD COLUMN gst_total REAL NOT NULL DEFAULT 0',
  'ALTER TABLE bills ADD COLUMN payment_type TEXT DEFAULT "Cash"',
  'ALTER TABLE bills ADD COLUMN cash_given REAL NOT NULL DEFAULT 0',
  'ALTER TABLE bills ADD COLUMN change_given REAL NOT NULL DEFAULT 0',
  'ALTER TABLE bills ADD COLUMN status TEXT DEFAULT "paid"',
  'ALTER TABLE bills ADD COLUMN split_details TEXT',
  'ALTER TABLE bill_items ADD COLUMN gst TEXT DEFAULT "0%"',
  'ALTER TABLE bill_items ADD COLUMN gst_amount REAL NOT NULL DEFAULT 0',
];

function formatItemRow(row) {
  if (!row) return null;
  return {
    ...row,
    segment: row.segment || 'Nursery',
    image_url: row.image_url || '',
    price: Number(row.price) || 0,
    stock: row.stock != null ? Number(row.stock) : 25,
    min_stock: row.min_stock != null ? Number(row.min_stock) : 5,
    tags: normalizeTags(row.tags),
  };
}

function formatBillRow(row) {
  if (!row) return null;
  let splitDetails = row.split_details ?? null;
  if (typeof splitDetails === 'string') {
    const trimmed = splitDetails.trim();
    if (trimmed) {
      try {
        splitDetails = JSON.parse(trimmed);
      } catch (e) {
        // Keep raw value if not valid JSON
      }
    } else {
      splitDetails = null;
    }
  }
  return {
    ...row,
    split_details: splitDetails,
  };
}

export async function initDb() {
  const db = await getDb();
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      gstin TEXT DEFAULT '',
      updated_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT DEFAULT '',
      price REAL NOT NULL DEFAULT 0,
      unit TEXT DEFAULT 'each',
      gst TEXT DEFAULT '0%',
      emoji TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      segment TEXT DEFAULT 'Nursery',
      image_url TEXT DEFAULT '',
      stock REAL NOT NULL DEFAULT 25,
      min_stock REAL NOT NULL DEFAULT 5,
      updated_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      customer_id TEXT,
      customer_name TEXT DEFAULT 'Walk-in',
      bill_no TEXT DEFAULT '',
      order_type TEXT DEFAULT 'takeaway',
      table_no TEXT DEFAULT '',
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      gst_total REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      payment_type TEXT DEFAULT 'Cash',
      cash_given REAL NOT NULL DEFAULT 0,
      change_given REAL NOT NULL DEFAULT 0,
      status TEXT DEFAULT 'paid',
      split_details TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS bill_items (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      item_id TEXT,
      name TEXT NOT NULL,
      qty REAL NOT NULL DEFAULT 1,
      price REAL NOT NULL DEFAULT 0,
      gst TEXT DEFAULT '0%',
      gst_amount REAL NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS stock_entries (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      item_name TEXT DEFAULT '',
      type TEXT NOT NULL,
      qty REAL NOT NULL DEFAULT 0,
      prev_stock REAL NOT NULL DEFAULT 0,
      new_stock REAL NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      segment TEXT DEFAULT 'Nursery',
      icon TEXT DEFAULT '',
      updated_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
  `);

  for (const sql of MIGRATIONS) {
    try {
      await db.execAsync(sql);
    } catch (e) {
      // Ignore duplicate column errors on existing databases
    }
  }

  const seeded = await getMeta('seeded_v1');
  const itemCountRow = await db.getFirstAsync('SELECT COUNT(*) AS cnt FROM items');
  if (!seeded && (!itemCountRow || itemCountRow.cnt === 0)) {
    const now = Date.now();
    await db.withTransactionAsync(async () => {
      for (const it of SEED_ITEMS) {
        await db.runAsync(
          'INSERT OR IGNORE INTO items (id,name,category,price,unit,gst,emoji,tags,segment,image_url,stock,min_stock,updated_at,synced) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0)',
          [
            it.id,
            it.name,
            it.category || '',
            Number(it.price) || 0,
            it.unit || 'each',
            it.gst || '0%',
            it.emoji || '',
            serializeTags(it.tags),
            it.segment || 'Nursery',
            it.image_url || '',
            it.stock != null ? Number(it.stock) : 25,
            it.min_stock != null ? Number(it.min_stock) : 5,
            now,
          ]
        );
      }
      const custCountRow = await db.getFirstAsync('SELECT COUNT(*) AS cnt FROM customers');
      if (!custCountRow || custCountRow.cnt === 0) {
        for (const c of SEED_CUSTOMERS) {
          await db.runAsync(
            'INSERT OR IGNORE INTO customers (id,name,phone,address,gstin,updated_at,synced) VALUES (?,?,?,?,?,?,0)',
            [c.id, c.name, c.phone || '', c.address || '', c.gstin || '', now]
          );
        }
      }
    });
    await setMeta('seeded_v1', '1');
  } else {
    const now = Date.now();
    await db.withTransactionAsync(async () => {
      // Backfill segment & image_url on existing seeded items if missing
      for (const it of SEED_ITEMS) {
        await db.runAsync(
          `UPDATE items
             SET segment = CASE WHEN segment IS NULL OR segment = '' THEN ? ELSE segment END,
                 image_url = CASE WHEN image_url IS NULL OR image_url = '' THEN ? ELSE image_url END
           WHERE id = ? AND (segment IS NULL OR segment = '' OR image_url IS NULL OR image_url = '')`,
          [it.segment || 'Nursery', it.image_url || '', it.id]
        );
      }
      await db.runAsync(
        `UPDATE items SET segment = 'Nursery' WHERE segment IS NULL OR segment = ''`
      );
      await db.runAsync(`UPDATE items SET stock = 25 WHERE stock IS NULL`);
      await db.runAsync(`UPDATE items SET min_stock = 5 WHERE min_stock IS NULL`);
      // Insert Fancy seed items if none exist yet
      const fancyRow = await db.getFirstAsync(
        "SELECT COUNT(*) AS cnt FROM items WHERE segment = 'Fancy'"
      );
      if (!fancyRow || fancyRow.cnt === 0) {
        for (const it of SEED_ITEMS.filter((s) => s.segment === 'Fancy')) {
          await db.runAsync(
            'INSERT OR IGNORE INTO items (id,name,category,price,unit,gst,emoji,tags,segment,image_url,stock,min_stock,updated_at,synced) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0)',
            [
              it.id,
              it.name,
              it.category || '',
              Number(it.price) || 0,
              it.unit || 'each',
              it.gst || '0%',
              it.emoji || '',
              serializeTags(it.tags),
              it.segment || 'Fancy',
              it.image_url || '',
              it.stock != null ? Number(it.stock) : 25,
              it.min_stock != null ? Number(it.min_stock) : 5,
              now,
            ]
          );
        }
      }
    });
  }

  const catCountRow = await db.getFirstAsync('SELECT COUNT(*) AS cnt FROM categories');
  if (!catCountRow || catCountRow.cnt === 0) {
    const now = Date.now();
    await db.withTransactionAsync(async () => {
      for (const cat of SEED_CATEGORIES) {
        await db.runAsync(
          'INSERT OR IGNORE INTO categories (id,name,segment,icon,updated_at,synced) VALUES (?,?,?,?,?,0)',
          [cat.id, cat.name, cat.segment || 'Nursery', cat.icon || '', now]
        );
      }
    });
  }
}

// ---------- customers ----------
export async function listCustomers(search = '') {
  const db = await getDb();
  const q = String(search || '').trim();
  if (q) {
    const like = `%${q}%`;
    return db.getAllAsync(
      'SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? OR gstin LIKE ? ORDER BY name COLLATE NOCASE',
      [like, like, like]
    );
  }
  return db.getAllAsync('SELECT * FROM customers ORDER BY name COLLATE NOCASE');
}

export async function getCustomer(id) {
  const db = await getDb();
  return db.getFirstAsync('SELECT * FROM customers WHERE id = ?', [id]);
}

export async function upsertCustomer(c) {
  const db = await getDb();
  const now = Date.now();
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
  await db.runAsync(
    `INSERT INTO customers (id,name,phone,address,gstin,updated_at,synced)
     VALUES (?,?,?,?,?,?,0)
     ON CONFLICT(id) DO UPDATE SET
       name=excluded.name,
       phone=excluded.phone,
       address=excluded.address,
       gstin=excluded.gstin,
       updated_at=excluded.updated_at,
       synced=0`,
    [record.id, record.name, record.phone, record.address, record.gstin, record.updated_at]
  );
  return record;
}

export const saveCustomer = upsertCustomer;

export async function deleteCustomer(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM customers WHERE id = ?', [id]);
}

// ---------- items ----------
export async function listItems(search = '', category = '', segment = '') {
  const db = await getDb();
  const clauses = [];
  const params = [];
  const seg = String(segment || '').trim();
  if (seg && seg !== 'All') {
    clauses.push("COALESCE(NULLIF(segment, ''), 'Nursery') = ?");
    params.push(seg);
  }
  const cat = String(category || '').trim();
  if (cat && cat !== 'All') {
    clauses.push('category = ?');
    params.push(cat);
  }
  const q = String(search || '').trim();
  if (q) {
    const like = `%${q}%`;
    clauses.push('(name LIKE ? OR category LIKE ? OR tags LIKE ?)');
    params.push(like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.getAllAsync(
    `SELECT * FROM items ${where} ORDER BY name COLLATE NOCASE`,
    params
  );
  return rows.map(formatItemRow);
}

export async function upsertItem(item) {
  const db = await getDb();
  const now = Date.now();
  const id = item.id || uid();
  const tags = normalizeTags(item.tags);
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
    tags,
    stock: item.stock != null ? Number(item.stock) : 25,
    min_stock: item.min_stock != null ? Number(item.min_stock) : 5,
    updated_at: now,
    synced: 0,
  };
  await db.runAsync(
    `INSERT INTO items (id,name,category,price,unit,gst,emoji,tags,segment,image_url,stock,min_stock,updated_at,synced)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0)
     ON CONFLICT(id) DO UPDATE SET
       name=excluded.name,
       category=excluded.category,
       price=excluded.price,
       unit=excluded.unit,
       gst=excluded.gst,
       emoji=excluded.emoji,
       tags=excluded.tags,
       segment=excluded.segment,
       image_url=excluded.image_url,
       stock=excluded.stock,
       min_stock=excluded.min_stock,
       updated_at=excluded.updated_at,
       synced=0`,
    [
      record.id,
      record.name,
      record.category,
      record.price,
      record.unit,
      record.gst,
      record.emoji,
      serializeTags(tags),
      record.segment,
      record.image_url,
      record.stock,
      record.min_stock,
      record.updated_at,
    ]
  );
  return record;
}

export const saveItem = upsertItem;

export async function deleteItem(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM items WHERE id = ?', [id]);
}

// ---------- categories ----------
export async function listCategories(search = '', segment = '') {
  const db = await getDb();
  const clauses = [];
  const params = [];
  const seg = String(segment || '').trim();
  if (seg && seg !== 'All') {
    clauses.push("COALESCE(NULLIF(segment, ''), 'Nursery') = ?");
    params.push(seg);
  }
  const q = String(search || '').trim();
  if (q) {
    const like = `%${q}%`;
    clauses.push('name LIKE ?');
    params.push(like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.getAllAsync(
    `SELECT * FROM categories ${where} ORDER BY name COLLATE NOCASE`,
    params
  );
}

export async function upsertCategory(cat) {
  const db = await getDb();
  const now = Date.now();
  const id = cat.id || uid();
  const record = {
    id,
    name: String(cat.name || '').trim(),
    segment: cat.segment || 'Nursery',
    icon: cat.icon || '',
    updated_at: now,
    synced: 0,
  };
  await db.runAsync(
    `INSERT INTO categories (id,name,segment,icon,updated_at,synced)
     VALUES (?,?,?,?,?,0)
     ON CONFLICT(id) DO UPDATE SET
       name=excluded.name,
       segment=excluded.segment,
       icon=excluded.icon,
       updated_at=excluded.updated_at,
       synced=0`,
    [record.id, record.name, record.segment, record.icon, record.updated_at]
  );
  return record;
}

export async function deleteCategory(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM categories WHERE id = ?', [id]);
}

// ---------- stock_entries ----------
export async function addStockEntry({ item_id, type, qty, note = '' }) {
  const db = await getDb();
  const now = Date.now();
  const qtyNum = Number(qty) || 0;
  let result = null;

  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync('SELECT * FROM items WHERE id = ?', [item_id]);
    if (!row) {
      throw new Error(`Item not found: ${item_id}`);
    }
    const prev_stock = row.stock != null ? Number(row.stock) : 25;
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

    await db.runAsync(
      'UPDATE items SET stock = ?, updated_at = ?, synced = 0 WHERE id = ?',
      [new_stock, now, item_id]
    );

    const entry = {
      id: uid(),
      item_id: row.id,
      item_name: row.name || '',
      type,
      qty: qtyNum,
      prev_stock,
      new_stock,
      note: note != null ? String(note) : '',
      created_at: now,
    };

    await db.runAsync(
      `INSERT INTO stock_entries (id, item_id, item_name, type, qty, prev_stock, new_stock, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.item_id,
        entry.item_name,
        entry.type,
        entry.qty,
        entry.prev_stock,
        entry.new_stock,
        entry.note,
        entry.created_at,
      ]
    );

    const updatedRow = await db.getFirstAsync('SELECT * FROM items WHERE id = ?', [item_id]);
    result = { item: formatItemRow(updatedRow), entry };
  });

  return result;
}

export async function listStockEntries(limit = 50) {
  const db = await getDb();
  const lim = Math.max(1, Number(limit) || 50);
  return db.getAllAsync(
    'SELECT * FROM stock_entries ORDER BY created_at DESC LIMIT ?',
    [lim]
  );
}

// ---------- bills ----------
export async function createBill(billData, items) {
  const db = await getDb();
  const { billRecord, normalizedItems } = prepareBillAndItems(billData, items);
  const splitDetails = billData && billData.split_details ? billData.split_details : null;
  const serializedSplitDetails = splitDetails
    ? typeof splitDetails === 'string'
      ? splitDetails
      : JSON.stringify(splitDetails)
    : null;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO bills (
        id,customer_id,customer_name,bill_no,order_type,table_no,
        subtotal,discount,gst_total,total,payment_type,cash_given,change_given,
        status,split_details,created_at,updated_at,synced
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
      [
        billRecord.id,
        billRecord.customer_id,
        billRecord.customer_name,
        billRecord.bill_no,
        billRecord.order_type,
        billRecord.table_no,
        billRecord.subtotal,
        billRecord.discount,
        billRecord.gst_total,
        billRecord.total,
        billRecord.payment_type,
        billRecord.cash_given,
        billRecord.change_given,
        billRecord.status,
        serializedSplitDetails,
        billRecord.created_at,
        billRecord.updated_at,
      ]
    );
    for (const bi of normalizedItems) {
      await db.runAsync(
        `INSERT INTO bill_items (
          id,bill_id,item_id,name,qty,price,gst,gst_amount,updated_at,synced
        ) VALUES (?,?,?,?,?,?,?,?,?,0)`,
        [
          bi.id,
          bi.bill_id,
          bi.item_id,
          bi.name,
          bi.qty,
          bi.price,
          bi.gst,
          bi.gst_amount,
          bi.updated_at,
        ]
      );
    }
    if (billRecord.status === 'paid') {
      for (const bi of normalizedItems) {
        if (!bi.item_id) continue;
        const itemRow = await db.getFirstAsync('SELECT id, stock FROM items WHERE id = ?', [bi.item_id]);
        if (!itemRow) continue;
        const curStock = itemRow.stock != null ? Number(itemRow.stock) : 25;
        const nextStock = Math.max(0, curStock - (Number(bi.qty) || 0));
        await db.runAsync(
          'UPDATE items SET stock = ?, updated_at = ?, synced = 0 WHERE id = ?',
          [nextStock, billRecord.updated_at, bi.item_id]
        );
      }
    }
  });
  return { ...billRecord, split_details: splitDetails };
}

export async function updateBillStatus(id, status) {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    'UPDATE bills SET status = ?, updated_at = ?, synced = 0 WHERE id = ?',
    [status, now, id]
  );
  return db.getFirstAsync('SELECT * FROM bills WHERE id = ?', [id]);
}

export async function listBills(search = '', filters = {}) {
  const db = await getDb();
  const clauses = [];
  const params = [];

  const q = String(search || '').trim();
  if (q) {
    const like = `%${q}%`;
    clauses.push('(customer_name LIKE ? OR bill_no LIKE ? OR id LIKE ? OR table_no LIKE ?)');
    params.push(like, like, like, like);
  }
  if (filters && filters.status && filters.status !== 'all') {
    clauses.push('status = ?');
    params.push(filters.status);
  }
  if (filters && filters.order_type && filters.order_type !== 'all') {
    clauses.push('order_type = ?');
    params.push(filters.order_type);
  }
  if (filters && filters.payment_type && filters.payment_type !== 'all') {
    clauses.push('payment_type = ?');
    params.push(filters.payment_type);
  }
  if (filters && filters.from) {
    clauses.push('created_at >= ?');
    params.push(Number(filters.from));
  }
  if (filters && filters.to) {
    clauses.push('created_at <= ?');
    params.push(Number(filters.to));
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await db.getAllAsync(`SELECT * FROM bills ${where} ORDER BY created_at DESC`, params);
  return rows.map(formatBillRow);
}

export async function getBillWithItems(id) {
  const db = await getDb();
  const bill = await db.getFirstAsync('SELECT * FROM bills WHERE id = ?', [id]);
  const items = await db.getAllAsync('SELECT * FROM bill_items WHERE bill_id = ?', [id]);
  return { bill: formatBillRow(bill), items };
}

export const getBill = getBillWithItems;

export async function deleteBill(id) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM bill_items WHERE bill_id = ?', [id]);
    await db.runAsync('DELETE FROM bills WHERE id = ?', [id]);
  });
}

// ---------- dashboard ----------
export async function getDashboardStats() {
  const db = await getDb();
  const [customers, items, bills] = await Promise.all([
    db.getAllAsync('SELECT * FROM customers'),
    db.getAllAsync('SELECT * FROM items'),
    db.getAllAsync('SELECT * FROM bills'),
  ]);
  return computeDashboardStatsFromData({ customers, items, bills });
}

// ---------- sync helpers ----------
const VALID_TABLES = ['customers', 'items', 'bills', 'bill_items'];

export async function getAllForSync() {
  const db = await getDb();
  const [customers, items, bills, bill_items] = await Promise.all([
    db.getAllAsync('SELECT * FROM customers WHERE synced = 0'),
    db.getAllAsync('SELECT * FROM items WHERE synced = 0'),
    db.getAllAsync('SELECT * FROM bills WHERE synced = 0'),
    db.getAllAsync('SELECT * FROM bill_items WHERE synced = 0'),
  ]);
  return {
    customers,
    items: items.map(formatItemRow),
    bills,
    bill_items,
  };
}

export async function applyRemoteRows(table, rows = []) {
  if (!VALID_TABLES.includes(table) || !rows.length) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const r of rows) {
      if (!r || !r.id) continue;
      const local = await db.getFirstAsync(`SELECT updated_at FROM ${table} WHERE id = ?`, [r.id]);
      if (local && (r.updated_at || 0) <= (local.updated_at || 0)) continue;

      if (table === 'customers') {
        await db.runAsync(
          `INSERT INTO customers (id,name,phone,address,gstin,updated_at,synced)
           VALUES (?,?,?,?,?,?,1)
           ON CONFLICT(id) DO UPDATE SET
             name=excluded.name, phone=excluded.phone, address=excluded.address,
             gstin=excluded.gstin, updated_at=excluded.updated_at, synced=1`,
          [r.id, r.name || '', r.phone || '', r.address || '', r.gstin || '', r.updated_at || Date.now()]
        );
      } else if (table === 'items') {
        await db.runAsync(
          `INSERT INTO items (id,name,category,price,unit,gst,emoji,tags,segment,image_url,stock,min_stock,updated_at,synced)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)
           ON CONFLICT(id) DO UPDATE SET
             name=excluded.name, category=excluded.category, price=excluded.price,
             unit=excluded.unit, gst=excluded.gst, emoji=excluded.emoji,
             tags=excluded.tags, segment=excluded.segment, image_url=excluded.image_url,
             stock=excluded.stock, min_stock=excluded.min_stock,
             updated_at=excluded.updated_at, synced=1`,
          [
            r.id,
            r.name || '',
            r.category || '',
            Number(r.price) || 0,
            r.unit || 'each',
            r.gst || '0%',
            r.emoji || '',
            serializeTags(r.tags),
            r.segment || 'Nursery',
            r.image_url || '',
            r.stock != null ? Number(r.stock) : 25,
            r.min_stock != null ? Number(r.min_stock) : 5,
            r.updated_at || Date.now(),
          ]
        );
      } else if (table === 'bills') {
        await db.runAsync(
          `INSERT INTO bills (
            id,customer_id,customer_name,bill_no,order_type,table_no,
            subtotal,discount,gst_total,total,payment_type,cash_given,change_given,
            status,split_details,created_at,updated_at,synced
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)
          ON CONFLICT(id) DO UPDATE SET
            customer_id=excluded.customer_id, customer_name=excluded.customer_name,
            bill_no=excluded.bill_no, order_type=excluded.order_type, table_no=excluded.table_no,
            subtotal=excluded.subtotal, discount=excluded.discount, gst_total=excluded.gst_total,
            total=excluded.total, payment_type=excluded.payment_type, cash_given=excluded.cash_given,
            change_given=excluded.change_given, status=excluded.status, split_details=excluded.split_details,
            created_at=excluded.created_at, updated_at=excluded.updated_at, synced=1`,
          [
            r.id,
            r.customer_id || null,
            r.customer_name || 'Walk-in',
            r.bill_no || '',
            r.order_type || 'takeaway',
            r.table_no || '',
            Number(r.subtotal) || 0,
            Number(r.discount) || 0,
            Number(r.gst_total) || 0,
            Number(r.total) || 0,
            r.payment_type || 'Cash',
            Number(r.cash_given) || 0,
            Number(r.change_given) || 0,
            r.status || 'paid',
            r.split_details != null
              ? typeof r.split_details === 'string'
                ? r.split_details
                : JSON.stringify(r.split_details)
              : null,
            r.created_at || r.updated_at || Date.now(),
            r.updated_at || Date.now(),
          ]
        );
      } else if (table === 'bill_items') {
        await db.runAsync(
          `INSERT INTO bill_items (
            id,bill_id,item_id,name,qty,price,gst,gst_amount,updated_at,synced
          ) VALUES (?,?,?,?,?,?,?,?,?,1)
          ON CONFLICT(id) DO UPDATE SET
            bill_id=excluded.bill_id, item_id=excluded.item_id, name=excluded.name,
            qty=excluded.qty, price=excluded.price, gst=excluded.gst,
            gst_amount=excluded.gst_amount, updated_at=excluded.updated_at, synced=1`,
          [
            r.id,
            r.bill_id,
            r.item_id || null,
            r.name || '',
            Number(r.qty) || 1,
            Number(r.price) || 0,
            r.gst || '0%',
            Number(r.gst_amount) || 0,
            r.updated_at || Date.now(),
          ]
        );
      }
    }
  });
}

export async function markSynced(table, ids = []) {
  if (!VALID_TABLES.includes(table) || !ids.length) return;
  const db = await getDb();
  const placeholders = ids.map(() => '?').join(',');
  await db.runAsync(`UPDATE ${table} SET synced = 1 WHERE id IN (${placeholders})`, ids);
}

// ---------- sync meta ----------
export async function getMeta(key) {
  const db = await getDb();
  const row = await db.getFirstAsync('SELECT value FROM sync_meta WHERE key = ?', [key]);
  return row ? row.value : null;
}

export async function setMeta(key, val) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO sync_meta (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
    [key, String(val)]
  );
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
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM stock_entries;
      DELETE FROM bill_items;
      DELETE FROM bills;
      DELETE FROM items;
      DELETE FROM customers;
      DELETE FROM categories;
      DELETE FROM sync_meta;
    `);
  });
  await initDb();
}

export async function buildBackupCsv() {
  const db = await getDb();
  const [customers, items, bills, billItems] = await Promise.all([
    db.getAllAsync('SELECT * FROM customers ORDER BY name COLLATE NOCASE'),
    db.getAllAsync('SELECT * FROM items ORDER BY name COLLATE NOCASE'),
    db.getAllAsync('SELECT * FROM bills ORDER BY created_at DESC'),
    db.getAllAsync('SELECT * FROM bill_items'),
  ]);
  return buildCsvString({
    customers,
    items: items.map(formatItemRow),
    bills,
    billItems,
  });
}
