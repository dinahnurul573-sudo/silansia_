(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});
  const DB_NAME = 'silansia_db';
  const DB_VERSION = 3;

  const STORES = [
    { name: 'users_petugas', keyPath: 'id', indexes: [{ name: 'username', keyPath: 'username', unique: true }] },
    { name: 'lansia_profiles', keyPath: 'id', indexes: [{ name: 'nik', keyPath: 'nik', unique: false }, { name: 'posbindu', keyPath: 'posbindu', unique: false }] },
    { name: 'pemeriksaan', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }] },
    { name: 'jadwal_posbindu', keyPath: 'id', indexes: [{ name: 'tanggal', keyPath: 'tanggal', unique: false }] },
    { name: 'tindak_lanjut', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'status', keyPath: 'status', unique: false }] },
    { name: 'self_care_logs', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }] },
    { name: 'self_care_entries', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }, { name: 'aspek', keyPath: 'aspek', unique: false }] },
    { name: 'daily_evaluations', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }] },
    { name: 'consultations', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'status', keyPath: 'status', unique: false }, { name: 'createdAt', keyPath: 'createdAt', unique: false }] },
    { name: 'kehadiran_posyandu', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }, { name: 'jadwalId', keyPath: 'jadwalId', unique: false }] },
    { name: 'medications', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }] },
    { name: 'edukasi_media', keyPath: 'id', indexes: [{ name: 'tipe', keyPath: 'tipe', unique: false }] },
    { name: 'cognitive_scores', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }] },
    { name: 'food_logs', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }] },
    { name: 'home_safety', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }] },
    { name: 'voice_notes', keyPath: 'id', indexes: [{ name: 'lansiaId', keyPath: 'lansiaId', unique: false }, { name: 'tanggal', keyPath: 'tanggal', unique: false }] }
  ];

  let dbInstance = null;

  function open() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        STORES.forEach((def) => {
          if (!db.objectStoreNames.contains(def.name)) {
            const store = db.createObjectStore(def.name, { keyPath: def.keyPath });
            def.indexes.forEach((idx) => {
              store.createIndex(idx.name, idx.keyPath, { unique: idx.unique });
            });
          }
        });
      };
      req.onsuccess = (event) => {
        dbInstance = event.target.result;
        resolve(dbInstance);
      };
      req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB'));
    });
  }

  async function withStore(storeName, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = fn(store);
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error || new Error(`Transaksi ${storeName} gagal`));
    });
  }

  async function getAll(storeName) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function getById(storeName, id) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function getByIndex(storeName, indexName, value) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const idx = tx.objectStore(storeName).index(indexName);
      const req = idx.getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(storeName, item, options = {}) {
    const rec = (!options._fromSync && item && typeof item === 'object' && !item._syncUpdatedAt)
      ? { ...item, _syncUpdatedAt: new Date().toISOString() }
      : (!options._fromSync && item && typeof item === 'object'
        ? { ...item, _syncUpdatedAt: new Date().toISOString() }
        : item);
    await withStore(storeName, 'readwrite', (store) => store.put(rec));
    if (!options._fromSync && NS.sync && typeof NS.sync.enqueuePut === 'function') {
      NS.sync.enqueuePut(storeName, rec);
    }
    return rec;
  }

  async function putMany(storeName, items, options = {}) {
    const db = await open();
    const nowIso = new Date().toISOString();
    const recs = !options._fromSync
      ? items.map((item) => (item && typeof item === 'object' ? { ...item, _syncUpdatedAt: nowIso } : item))
      : items;
    const count = await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      recs.forEach((item) => store.put(item));
      tx.oncomplete = () => resolve(recs.length);
      tx.onerror = () => reject(tx.error);
    });
    if (!options._fromSync && NS.sync && typeof NS.sync.enqueuePutMany === 'function') {
      NS.sync.enqueuePutMany(storeName, recs);
    }
    return count;
  }

  async function remove(storeName, id, options = {}) {
    const res = await withStore(storeName, 'readwrite', (store) => store.delete(id));
    if (!options._fromSync && NS.sync && typeof NS.sync.enqueueDelete === 'function') {
      NS.sync.enqueueDelete(storeName, id);
    }
    return res;
  }

  async function clearStore(storeName) {
    return withStore(storeName, 'readwrite', (store) => store.clear());
  }

  async function clearAll() {
    for (const s of STORES) {
      await clearStore(s.name);
    }
  }

  async function exportAllJson() {
    const payload = {
      app: 'SILANSIA',
      version: DB_VERSION,
      exportedAt: new Date().toISOString(),
      stores: {}
    };
    for (const s of STORES) {
      payload.stores[s.name] = await getAll(s.name);
    }
    return payload;
  }

  async function importAllJson(payload) {
    if (!payload || !payload.stores || typeof payload.stores !== 'object') {
      throw new Error('Format file cadangan JSON tidak valid.');
    }
    await clearAll();
    for (const s of STORES) {
      const rows = payload.stores[s.name];
      if (Array.isArray(rows) && rows.length > 0) {
        await putMany(s.name, rows, { _fromSync: true });
      }
    }
    if (NS.sync && typeof NS.sync.pullNow === 'function') {
      await NS.sync.pullNow({ silent: true });
    }
  }

  NS.db = {
    STORES,
    open,
    getAll,
    getById,
    getByIndex,
    put,
    putMany,
    remove,
    clearStore,
    clearAll,
    exportAllJson,
    importAllJson
  };
})();
