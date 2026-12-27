import { uid, parseGstRate } from '../utils';

export function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    const trimmed = tags.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((t) => String(t).trim()).filter(Boolean);
        }
      } catch (e) {}
    }
    return trimmed.split(',').map((t) => t.trim()).filter(Boolean);
  }
  return [];
}

export function serializeTags(tags) {
  return JSON.stringify(normalizeTags(tags));
}

export function generateBillNo() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `VEHA-${yy}${mm}-${suffix}`;
}

export function prepareBillAndItems(billData, items = []) {
  const now = Date.now();
  const billId = (billData && billData.id) || uid();
  const isLegacyCustomer =
    billData &&
    billData.customer_id === undefined &&
    billData.total === undefined &&
    billData.bill_no === undefined &&
    billData.payment_type === undefined;

  const customerId = isLegacyCustomer
    ? billData.id || null
    : (billData && billData.customer_id) || null;
  const customerName = isLegacyCustomer
    ? billData.name || 'Walk-in'
    : (billData && billData.customer_name) || 'Walk-in';

  let computedSubtotal = 0;
  let computedGst = 0;

  const normalizedItems = (items || []).map((it) => {
    const qty = Number(it.qty) || 1;
    const price = Number(it.price ?? it.unit_price) || 0;
    const gst = it.gst != null ? String(it.gst) : '0%';
    const lineBase = qty * price;
    const gstRate = parseGstRate(gst);
    const gstAmount =
      it.gst_amount != null
        ? Number(it.gst_amount) || 0
        : Number(((lineBase * gstRate) / 100).toFixed(2));

    computedSubtotal += lineBase;
    computedGst += gstAmount;

    return {
      id: it.id && it.bill_id === billId ? it.id : uid(),
      bill_id: billId,
      item_id: it.item_id || it.itemId || it.id || null,
      name: it.name || '',
      qty,
      price,
      gst,
      gst_amount: gstAmount,
      updated_at: now,
      synced: 0,
    };
  });

  const subtotal =
    !isLegacyCustomer && billData && billData.subtotal != null
      ? Number(billData.subtotal) || 0
      : Number(computedSubtotal.toFixed(2));
  const discount =
    !isLegacyCustomer && billData && billData.discount != null
      ? Number(billData.discount) || 0
      : 0;
  const gstTotal =
    !isLegacyCustomer && billData && billData.gst_total != null
      ? Number(billData.gst_total) || 0
      : Number(computedGst.toFixed(2));
  const total =
    !isLegacyCustomer && billData && billData.total != null
      ? Number(billData.total) || 0
      : Number(Math.max(0, subtotal - discount + gstTotal).toFixed(2));

  const billRecord = {
    id: billId,
    customer_id: customerId,
    customer_name: customerName,
    bill_no: (!isLegacyCustomer && billData && billData.bill_no) || generateBillNo(),
    order_type: (!isLegacyCustomer && billData && billData.order_type) || 'takeaway',
    table_no: (!isLegacyCustomer && billData && billData.table_no) || '',
    subtotal,
    discount,
    gst_total: gstTotal,
    total,
    payment_type: (!isLegacyCustomer && billData && billData.payment_type) || 'Cash',
    cash_given:
      !isLegacyCustomer && billData && billData.cash_given != null
        ? Number(billData.cash_given) || 0
        : 0,
    change_given:
      !isLegacyCustomer && billData && billData.change_given != null
        ? Number(billData.change_given) || 0
        : 0,
    status: (!isLegacyCustomer && billData && billData.status) || 'paid',
    created_at:
      !isLegacyCustomer && billData && billData.created_at ? Number(billData.created_at) : now,
    updated_at: now,
    synced: 0,
  };

  return { billRecord, normalizedItems };
}

export function computeDashboardStatsFromData({ customers, items, bills }) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayStartMs = startOfDay.getTime();

  const sortedBills = [...bills].sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
  const sortedCustomers = [...customers].sort(
    (a, b) => (b.updated_at || 0) - (a.updated_at || 0)
  );

  const todayBills = sortedBills.filter((b) => (b.created_at || 0) >= todayStartMs);
  const todayRevenue = todayBills.reduce((s, b) => s + (Number(b.total) || 0), 0);
  const totalRevenue = sortedBills.reduce((s, b) => s + (Number(b.total) || 0), 0);
  const pendingBills = sortedBills.filter(
    (b) => b.status === 'pending' || b.status === 'draft'
  ).length;

  return {
    todayRevenue,
    todayBills: todayBills.length,
    totalRevenue,
    totalBills: sortedBills.length,
    pendingBills,
    customerCount: customers.length,
    itemCount: items.length,
    recentBills: sortedBills.slice(0, 5),
    recentCustomers: sortedCustomers.slice(0, 4),
  };
}

function csvCell(v) {
  const s = v == null ? '' : String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsvString({ customers, items, bills, billItems }) {
  const headers = [
    'type',
    'id',
    'name',
    'phone',
    'address',
    'gstin',
    'category',
    'price',
    'unit',
    'gst',
    'emoji',
    'tags',
    'bill_id',
    'bill_no',
    'customer_id',
    'customer_name',
    'order_type',
    'table_no',
    'subtotal',
    'discount',
    'gst_total',
    'total',
    'payment_type',
    'cash_given',
    'change_given',
    'status',
    'item_id',
    'qty',
    'gst_amount',
    'created_at',
    'updated_at',
  ];

  const rows = [];
  const pushRow = (type, obj) => {
    const rowObj = { type, ...obj };
    rows.push(headers.map((h) => csvCell(rowObj[h])).join(','));
  };

  (customers || []).forEach((c) => {
    pushRow('customer', {
      id: c.id,
      name: c.name,
      phone: c.phone || '',
      address: c.address || '',
      gstin: c.gstin || '',
      updated_at: c.updated_at || '',
    });
  });

  (items || []).forEach((it) => {
    pushRow('item', {
      id: it.id,
      name: it.name,
      category: it.category || '',
      price: it.price ?? 0,
      unit: it.unit || '',
      gst: it.gst || '',
      emoji: it.emoji || '',
      tags: normalizeTags(it.tags).join('|'),
      updated_at: it.updated_at || '',
    });
  });

  (bills || []).forEach((b) => {
    pushRow('bill', {
      id: b.id,
      bill_no: b.bill_no || '',
      customer_id: b.customer_id || '',
      customer_name: b.customer_name || '',
      order_type: b.order_type || '',
      table_no: b.table_no || '',
      subtotal: b.subtotal ?? 0,
      discount: b.discount ?? 0,
      gst_total: b.gst_total ?? 0,
      total: b.total ?? 0,
      payment_type: b.payment_type || '',
      cash_given: b.cash_given ?? 0,
      change_given: b.change_given ?? 0,
      status: b.status || '',
      created_at: b.created_at ? new Date(b.created_at).toISOString() : '',
      updated_at: b.updated_at ? new Date(b.updated_at).toISOString() : '',
    });
  });

  (billItems || []).forEach((bi) => {
    pushRow('bill_item', {
      id: bi.id,
      bill_id: bi.bill_id || '',
      item_id: bi.item_id || '',
      name: bi.name || '',
      qty: bi.qty ?? 0,
      price: bi.price ?? 0,
      gst: bi.gst || '',
      gst_amount: bi.gst_amount ?? 0,
      updated_at: bi.updated_at || '',
    });
  });

  return [headers.join(','), ...rows].join('\n');
}
