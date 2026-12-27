import {
  getAllForSync,
  applyRemoteRows,
  markSynced,
  getMeta,
  setMeta,
} from '../db';
import { firebaseConfig, isFirebaseConfigured } from '../config/firebaseConfig';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  query,
  where,
  onSnapshot,
  setDoc,
  deleteDoc,
  doc,
} from 'firebase/firestore';

export { isFirebaseConfigured };

let app = null;
let fsDb = null;

function getFs() {
  if (!isFirebaseConfigured()) return null;
  if (!fsDb) {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    fsDb = getFirestore(app);
  }
  return fsDb;
}

function stripSynced(row) {
  const { synced, ...rest } = row;
  return rest;
}

export async function pushAll() {
  const fs = getFs();
  if (!fs) return;
  const pending = await getAllForSync();
  for (const table of ['customers', 'items', 'bills', 'bill_items']) {
    const rows = pending[table] || [];
    if (!rows.length) continue;
    const pushedIds = [];
    for (const r of rows) {
      await setDoc(doc(fs, table, r.id), stripSynced(r), { merge: true });
      pushedIds.push(r.id);
    }
    await markSynced(table, pushedIds);
  }
}

export async function pullAll() {
  const fs = getFs();
  if (!fs) return;
  const lastRaw = await getMeta('last_sync');
  const last = lastRaw ? Number(lastRaw) : 0;
  let maxTs = last;

  for (const table of ['customers', 'items', 'bills', 'bill_items']) {
    const q = query(collection(fs, table), where('updated_at', '>', last));
    const snap = await getDocs(q);
    const rows = [];
    for (const d of snap.docs) {
      const data = d.data();
      rows.push(data);
      if (data.updated_at && data.updated_at > maxTs) {
        maxTs = data.updated_at;
      }
    }
    if (rows.length) {
      await applyRemoteRows(table, rows);
    }
  }

  if (maxTs > last) {
    await setMeta('last_sync', String(maxTs));
  }
}

export async function syncNow() {
  if (!getFs()) return false;
  await pushAll();
  await pullAll();
  return true;
}

export async function deleteBillRemote(id) {
  const fs = getFs();
  if (!fs || !id) return;
  try {
    await deleteDoc(doc(fs, 'bills', id));
  } catch (e) {}
  try {
    const q = query(collection(fs, 'bill_items'), where('bill_id', '==', id));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await deleteDoc(doc(fs, 'bill_items', d.id));
    }
  } catch (e) {}
}

export function subscribeRealtime(onChange) {
  const fs = getFs();
  if (!fs) return () => {};
  const tables = ['customers', 'items', 'bills', 'bill_items'];
  const unsubs = tables.map((table) =>
    onSnapshot(collection(fs, table), (snap) => {
      (async () => {
        const changed = [];
        for (const d of snap.docChanges()) {
          if (d.type === 'added' || d.type === 'modified') {
            changed.push(d.doc.data());
          }
        }
        if (changed.length) {
          await applyRemoteRows(table, changed);
          if (onChange) onChange(table);
        }
      })();
    })
  );
  return () => {
    unsubs.forEach((u) => u && u());
  };
}
