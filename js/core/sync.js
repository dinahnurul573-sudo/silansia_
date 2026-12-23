(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});
  const CONFIG_STORAGE_KEY = 'silansia_cloud_sync_config_v1';
  const QUEUE_STORAGE_KEY = 'silansia_sync_queue_v1';
  const TAB_PING_KEY = 'silansia_tab_ping_v1';
  const POLL_INTERVAL_MS = 10000;

  const CHILD_STORES_WITH_LANSIA_ID = [
    'pemeriksaan',
    'tindak_lanjut',
    'self_care_logs',
    'self_care_entries',
    'daily_evaluations',
    'consultations',
    'kehadiran_posyandu',
    'medications',
    'cognitive_scores',
    'food_logs',
    'home_safety',
    'voice_notes'
  ];

  let statusState = {
    mode: 'browser_only', // 'rtdb' | 'firestore' | 'local_server' | 'browser_only'
    state: 'idle', // 'idle' | 'syncing' | 'connected' | 'offline' | 'error'
    lastSyncAt: null,
    lastError: null,
    pendingCount: 0
  };

  let broadcastChannel = null;
  let rtdbEventSource = null;
  let pollTimer = null;
  let localServerChecked = false;
  let localServerAvailable = false;
  let syncInFlight = null;
  let started = false;

  function getStoredConfigOverride() {
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_e) {
      return null;
    }
  }

  function getConfig() {
    const fileCfg = (typeof window !== 'undefined' && window.SILANSIA_FIREBASE_CONFIG) || {};
    const override = getStoredConfigOverride() || {};
    const merged = {
      databaseURL: String(override.databaseURL || fileCfg.databaseURL || '').trim().replace(/\/+$/, ''),
      projectId: String(override.projectId || fileCfg.projectId || '').trim(),
      apiKey: String(override.apiKey || fileCfg.apiKey || '').trim(),
      authDomain: String(override.authDomain || fileCfg.authDomain || '').trim(),
      rootPath: String(override.rootPath || fileCfg.rootPath || 'silansia_central').trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'silansia_central'
    };
    return merged;
  }

  function getBackendMode() {
    const cfg = getConfig();
    if (cfg.databaseURL && /^https?:\/\//i.test(cfg.databaseURL)) return 'rtdb';
    if (cfg.projectId && cfg.apiKey) return 'firestore';
    if (localServerAvailable) return 'local_server';
    return 'browser_only';
  }

  function isCloudConfigured() {
    const mode = getBackendMode();
    return mode === 'rtdb' || mode === 'firestore' || mode === 'local_server';
  }

  function emitSyncEvent(detail = {}) {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(new CustomEvent('silansia:synced', { detail }));
    } catch (_e) {}
  }

  function emitStatusEvent() {
    if (typeof window === 'undefined') return;
    statusState.mode = getBackendMode();
    statusState.pendingCount = loadQueue().length;
    try {
      window.dispatchEvent(new CustomEvent('silansia:sync-status', { detail: { ...statusState } }));
    } catch (_e) {}
  }

  function encodeKey(id) {
    return encodeURIComponent(String(id || '')).replace(/\./g, '%2E');
  }

  function recordTimestamp(rec) {
    if (!rec || typeof rec !== 'object') return '';
    return String(rec._syncUpdatedAt || rec.updatedAt || rec.arahanAt || rec.customVoiceUpdatedAt || rec.createdAt || '');
  }

  function isDefaultUneditedBuiltin(storeName, item) {
    if (storeName !== 'edukasi_media' || !item) return false;
    const isBuilt = item.sumber === 'builtin' || item.isBuiltin === true;
    return isBuilt && !item.editedByPetugas && !item.customVoiceUpdatedAt;
  }

  function stripNonJsonBlobs(val) {
    if (val === null || val === undefined) return val;
    if (typeof Blob !== 'undefined' && val instanceof Blob) return null;
    if (Array.isArray(val)) return val.map(stripNonJsonBlobs);
    if (typeof val === 'object') {
      const out = {};
      Object.keys(val).forEach((k) => {
        const v = val[k];
        if (typeof Blob !== 'undefined' && v instanceof Blob) {
          out[k] = null;
        } else if (typeof v !== 'function' && v !== undefined) {
          out[k] = stripNonJsonBlobs(v);
        }
      });
      return out;
    }
    return val;
  }

  function mergePreservingLocalBlobs(localItem, remoteItem) {
    if (!localItem) return remoteItem;
    const merged = { ...remoteItem };
    if (localItem.videoBlob instanceof Blob && !(merged.videoBlob instanceof Blob)) {
      merged.videoBlob = localItem.videoBlob;
    }
    if (localItem.audioBlob instanceof Blob && !(merged.audioBlob instanceof Blob)) {
      merged.audioBlob = localItem.audioBlob;
    }
    if (Array.isArray(localItem.langkahDetail) && Array.isArray(merged.langkahDetail)) {
      merged.langkahDetail = merged.langkahDetail.map((st, idx) => {
        const lst = localItem.langkahDetail[idx];
        if (lst && lst.audioBlob instanceof Blob && !(st.audioBlob instanceof Blob)) {
          return { ...st, audioBlob: lst.audioBlob, audioDur: lst.audioDur || st.audioDur };
        }
        return st;
      });
    }
    return merged;
  }

  function loadQueue() {
    try {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  function saveQueue(q) {
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(q));
    } catch (_e) {}
  }

  function addQueueOp(op) {
    const queue = loadQueue();
    const filtered = queue.filter((q) => !(q.store === op.store && q.id === op.id));
    filtered.push(op);
    saveQueue(filtered);
    statusState.pendingCount = filtered.length;
  }

  function broadcastTabChange(storeName, action, id) {
    const payload = { store: storeName, action, id, ts: Date.now() };
    if (broadcastChannel) {
      try { broadcastChannel.postMessage(payload); } catch (_e) {}
    }
    try {
      localStorage.setItem(TAB_PING_KEY, JSON.stringify(payload));
    } catch (_e) {}
  }

  // ==================== BACKEND: FIREBASE RTDB ====================
  async function rtdbRequest(path, options = {}) {
    const cfg = getConfig();
    const url = `${cfg.databaseURL}/${cfg.rootPath}${path}.json`;
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Firebase RTDB (${res.status}): ${errText || res.statusText}`);
    }
    return res.json();
  }

  // ==================== BACKEND: CLOUD FIRESTORE ====================
  function firestoreBaseUrl() {
    const cfg = getConfig();
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents`;
  }

  async function firestoreFetchAll() {
    const cfg = getConfig();
    const col = `${cfg.rootPath}_records`;
    const stores = {};
    const deletions = {};
    let pageToken = '';

    do {
      const qs = new URLSearchParams({ pageSize: '300', key: cfg.apiKey });
      if (pageToken) qs.set('pageToken', pageToken);
      const url = `${firestoreBaseUrl()}/${encodeURIComponent(col)}?${qs.toString()}`;
      const res = await fetch(url);
      if (!res.ok) {
        if (res.status === 404) break;
        const txt = await res.text().catch(() => '');
        throw new Error(`Firestore (${res.status}): ${txt || res.statusText}`);
      }
      const data = await res.json();
      const docs = Array.isArray(data.documents) ? data.documents : [];
      docs.forEach((doc) => {
        const f = doc.fields || {};
        const store = f.store?.stringValue;
        const recordId = f.recordId?.stringValue;
        const deleted = Boolean(f.deleted?.booleanValue);
        const updatedAt = f.updatedAt?.stringValue || '';
        if (!store || !recordId) return;
        if (deleted) {
          deletions[store] = deletions[store] || {};
          deletions[store][encodeKey(recordId)] = { id: recordId, deletedAt: updatedAt };
        } else if (f.payloadJson?.stringValue) {
          try {
            const parsed = JSON.parse(f.payloadJson.stringValue);
            stores[store] = stores[store] || {};
            stores[store][encodeKey(recordId)] = parsed;
          } catch (_e) {}
        }
      });
      pageToken = data.nextPageToken || '';
    } while (pageToken);

    return { stores, deletions };
  }

  async function firestoreWriteOp(op) {
    const cfg = getConfig();
    const col = `${cfg.rootPath}_records`;
    const docId = `${op.store}__${encodeKey(op.id)}`;
    const url = `${firestoreBaseUrl()}/${encodeURIComponent(col)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(cfg.apiKey)}`;
    const body = {
      fields: {
        store: { stringValue: String(op.store) },
        recordId: { stringValue: String(op.id) },
        payloadJson: { stringValue: op.type === 'put' ? JSON.stringify(op.item) : '' },
        updatedAt: { stringValue: String(op.ts || new Date().toISOString()) },
        deleted: { booleanValue: op.type === 'delete' }
      }
    };
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Firestore write (${res.status}): ${txt || res.statusText}`);
    }
  }

  // ==================== BACKEND: LOCAL SERVER (server.ps1) ====================
  async function probeLocalServer() {
    if (localServerChecked) return localServerAvailable;
    localServerChecked = true;
    if (typeof window === 'undefined' || !window.location || window.location.protocol === 'file:') {
      localServerAvailable = false;
      return false;
    }
    try {
      const res = await fetch('/api/sync/status', { cache: 'no-store' });
      if (res.ok) {
        const j = await res.json().catch(() => null);
        localServerAvailable = Boolean(j && j.ok);
      } else {
        localServerAvailable = false;
      }
    } catch (_e) {
      localServerAvailable = false;
    }
    return localServerAvailable;
  }

  async function localServerFetchAll() {
    const res = await fetch('/api/sync', { cache: 'no-store' });
    if (!res.ok) throw new Error(`Server lokal (${res.status})`);
    return res.json();
  }

  async function localServerBatch(ops) {
    const res = await fetch('/api/sync/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ops })
    });
    if (!res.ok) throw new Error(`Server lokal batch (${res.status})`);
    return res.json();
  }

  // ==================== PUSH & MERGE ====================
  async function executeOpsRemote(ops) {
    if (!ops || ops.length === 0) return true;
    const mode = getBackendMode();
    if (mode === 'browser_only') return false;

    if (mode === 'local_server') {
      await localServerBatch(ops);
      return true;
    }

    if (mode === 'firestore') {
      for (const op of ops) {
        await firestoreWriteOp(op);
      }
      return true;
    }

    if (mode === 'rtdb') {
      for (const op of ops) {
        const key = encodeKey(op.id);
        if (op.type === 'put') {
          await rtdbRequest(`/stores/${op.store}/${key}`, {
            method: 'PUT',
            body: JSON.stringify(op.item)
          });
          // Bersihkan tombstone lama jika ID yang sama dibuat kembali
          await rtdbRequest(`/deletions/${op.store}/${key}`, { method: 'DELETE' }).catch(() => {});
        } else if (op.type === 'delete') {
          await rtdbRequest(`/stores/${op.store}/${key}`, { method: 'DELETE' }).catch(() => {});
          await rtdbRequest(`/deletions/${op.store}/${key}`, {
            method: 'PUT',
            body: JSON.stringify({ id: op.id, deletedAt: op.ts })
          });
        }
      }
      return true;
    }
    return false;
  }

  async function flushQueue() {
    const mode = getBackendMode();
    if (mode === 'browser_only') return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      statusState.state = 'offline';
      emitStatusEvent();
      return false;
    }
    const queue = loadQueue();
    if (queue.length === 0) return true;

    try {
      await executeOpsRemote(queue);
      saveQueue([]);
      statusState.pendingCount = 0;
      statusState.lastError = null;
      return true;
    } catch (err) {
      statusState.state = 'error';
      statusState.lastError = err.message;
      emitStatusEvent();
      return false;
    }
  }

  async function deduplicateLocalRecords({ pushFixes = false } = {}) {
    if (!NS.db || !NS.utils) return false;
    let changed = false;

    // 1. Deduplikasi lansia_profiles berdasarkan Nama Normalisasi + Tanggal Lahir
    const profiles = await NS.db.getAll('lansia_profiles');
    const groups = new Map();
    profiles.forEach((p) => {
      if (!p || p.statusAktif === false) return;
      const normName = NS.utils.normalizeText(p.nama);
      const dob = String(p.tanggalLahir || '').trim().slice(0, 10);
      if (!normName || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return;
      const key = `${normName}|${dob}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    });

    for (const [, list] of groups.entries()) {
      if (list.length <= 1) continue;
      list.sort((a, b) => {
        const ca = String(a.createdAt || '9999');
        const cb = String(b.createdAt || '9999');
        return ca.localeCompare(cb) || String(a.id).localeCompare(String(b.id));
      });
      const canon = { ...list[0] };
      const duplicates = list.slice(1);
      const dupIds = new Set(duplicates.map((d) => d.id));

      // Gabungkan field yang mungkin baru diisi oleh petugas lain
      const diseaseSet = new Set(Array.isArray(canon.riwayatPenyakit) ? canon.riwayatPenyakit : []);
      duplicates.forEach((d) => {
        if (!canon.tempatLahir && d.tempatLahir) canon.tempatLahir = d.tempatLahir;
        if (!canon.noHp && d.noHp) canon.noHp = d.noHp;
        if (!canon.posbindu && d.posbindu) canon.posbindu = d.posbindu;
        if (!canon.alamat && d.alamat) canon.alamat = d.alamat;
        if ((!canon.alergi || canon.alergi === 'Tidak ada') && d.alergi && d.alergi !== 'Tidak ada') {
          canon.alergi = d.alergi;
        }
        (Array.isArray(d.riwayatPenyakit) ? d.riwayatPenyakit : []).forEach((r) => diseaseSet.add(r));
      });
      canon.riwayatPenyakit = Array.from(diseaseSet);
      canon._syncUpdatedAt = new Date().toISOString();

      await NS.db.put('lansia_profiles', canon, { _fromSync: !pushFixes });

      // Pindahkan seluruh riwayat pemeriksaan, kehadiran, evaluasi, konsultasi ke ID kanonik
      for (const storeName of CHILD_STORES_WITH_LANSIA_ID) {
        const rows = await NS.db.getAll(storeName);
        for (const r of rows) {
          if (r && dupIds.has(r.lansiaId)) {
            const remapped = { ...r, lansiaId: canon.id, _syncUpdatedAt: new Date().toISOString() };
            await NS.db.put(storeName, remapped, { _fromSync: !pushFixes });
          }
        }
      }

      for (const d of duplicates) {
        await NS.db.remove('lansia_profiles', d.id, { _fromSync: !pushFixes });
      }
      changed = true;
    }

    // 2. Deduplikasi users_petugas berdasarkan username
    const petugas = await NS.db.getAll('users_petugas');
    const ptgGroups = new Map();
    petugas.forEach((u) => {
      const uname = NS.utils.normalizeText(u?.username);
      if (!uname) return;
      if (!ptgGroups.has(uname)) ptgGroups.set(uname, []);
      ptgGroups.get(uname).push(u);
    });
    for (const [, uList] of ptgGroups.entries()) {
      if (uList.length <= 1) continue;
      uList.sort((a, b) => String(a.createdAt || '9999').localeCompare(String(b.createdAt || '9999')) || String(a.id).localeCompare(String(b.id)));
      for (const dup of uList.slice(1)) {
        await NS.db.remove('users_petugas', dup.id, { _fromSync: !pushFixes });
        changed = true;
      }
    }

    return changed;
  }

  async function mergeRemoteSnapshot(snapshot, { pushMissingLocal = true } = {}) {
    const remoteStores = (snapshot && snapshot.stores) || {};
    const remoteDeletions = (snapshot && snapshot.deletions) || {};
    const changedStores = new Set();
    const opsToPush = [];
    const pendingQueue = loadQueue();
    const pendingDeleteSet = new Set(
      pendingQueue.filter((q) => q.type === 'delete').map((q) => `${q.store}::${q.id}`)
    );

    for (const storeDef of NS.db.STORES) {
      const storeName = storeDef.name;
      const localRows = await NS.db.getAll(storeName);
      const localMap = new Map(localRows.map((r) => [r.id, r]));

      const rawRemoteStore = remoteStores[storeName] || {};
      const remoteItems = Object.values(rawRemoteStore).filter((x) => x && x.id);
      const remoteMap = new Map(remoteItems.map((r) => [r.id, r]));

      const rawDels = remoteDeletions[storeName] || {};
      const delMap = new Map();
      Object.values(rawDels).forEach((d) => {
        if (d && d.id) delMap.set(d.id, d.deletedAt || '');
      });

      const toPutLocal = [];
      for (const rItem of remoteItems) {
        if (pendingDeleteSet.has(`${storeName}::${rItem.id}`)) continue;
        const delTs = delMap.get(rItem.id);
        const rTs = recordTimestamp(rItem);
        if (delTs && delTs > rTs) continue;

        const lItem = localMap.get(rItem.id);
        if (!lItem) {
          toPutLocal.push(rItem);
        } else {
          const lTs = recordTimestamp(lItem);
          if (rTs > lTs) {
            toPutLocal.push(mergePreservingLocalBlobs(lItem, rItem));
          }
        }
      }

      if (toPutLocal.length > 0) {
        await NS.db.putMany(storeName, toPutLocal, { _fromSync: true });
        changedStores.add(storeName);
      }

      // Terapkan penghapusan dari petugas lain
      for (const [delId, delTs] of delMap.entries()) {
        const lItem = localMap.get(delId);
        if (!lItem) continue;
        const lTs = recordTimestamp(lItem);
        if (!lTs || delTs >= lTs) {
          await NS.db.remove(storeName, delId, { _fromSync: true });
          changedStores.add(storeName);
        }
      }

      // Unggah data lama/lokal yang belum ada di database terpusat (agar data lama tetap aman & tergabung)
      if (pushMissingLocal) {
        for (const lItem of localRows) {
          if (isDefaultUneditedBuiltin(storeName, lItem)) continue;
          const delTs = delMap.get(lItem.id);
          const lTs = recordTimestamp(lItem);
          if (delTs && (!lTs || delTs >= lTs)) continue;

          const rItem = remoteMap.get(lItem.id);
          const rTs = rItem ? recordTimestamp(rItem) : '';
          if (!rItem || lTs > rTs) {
            const cleanItem = stripNonJsonBlobs({ ...lItem, _syncUpdatedAt: lTs || new Date().toISOString() });
            opsToPush.push({ type: 'put', store: storeName, id: lItem.id, item: cleanItem, ts: cleanItem._syncUpdatedAt });
          }
        }
      }
    }

    if (opsToPush.length > 0) {
      try {
        await executeOpsRemote(opsToPush);
      } catch (err) {
        opsToPush.forEach(addQueueOp);
        statusState.lastError = err.message;
      }
    }

    const dedupChanged = await deduplicateLocalRecords({ pushFixes: true });
    if (dedupChanged) changedStores.add('lansia_profiles');

    return Array.from(changedStores);
  }

  async function pullNow({ silent = false } = {}) {
    if (syncInFlight) return syncInFlight;
    syncInFlight = (async () => {
      await probeLocalServer();
      const mode = getBackendMode();
      if (mode === 'browser_only') {
        await deduplicateLocalRecords({ pushFixes: false });
        statusState.state = 'idle';
        emitStatusEvent();
        return { ok: true, mode, changedStores: [] };
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        statusState.state = 'offline';
        emitStatusEvent();
        return { ok: false, mode, offline: true, changedStores: [] };
      }

      statusState.state = 'syncing';
      emitStatusEvent();

      try {
        await flushQueue();
        let snapshot = null;
        if (mode === 'rtdb') {
          snapshot = await rtdbRequest('');
        } else if (mode === 'firestore') {
          snapshot = await firestoreFetchAll();
        } else if (mode === 'local_server') {
          snapshot = await localServerFetchAll();
        }

        const changedStores = await mergeRemoteSnapshot(snapshot || {}, { pushMissingLocal: true });
        statusState.state = 'connected';
        statusState.lastSyncAt = new Date().toISOString();
        statusState.lastError = null;
        emitStatusEvent();

        if (changedStores.length > 0) {
          emitSyncEvent({ changedStores, source: 'remote' });
        }
        return { ok: true, mode, changedStores };
      } catch (err) {
        statusState.state = 'error';
        statusState.lastError = err.message;
        emitStatusEvent();
        if (!silent && NS.ui && typeof NS.ui.toast === 'function') {
          NS.ui.toast(`Sinkronisasi tertunda: ${err.message}`, 'warn');
        }
        return { ok: false, mode, error: err.message, changedStores: [] };
      } finally {
        syncInFlight = null;
      }
    })();
    return syncInFlight;
  }

  function enqueuePut(storeName, item) {
    if (!item || !item.id || isDefaultUneditedBuiltin(storeName, item)) return;
    const nowIso = new Date().toISOString();
    const clean = stripNonJsonBlobs({ ...item, _syncUpdatedAt: item._syncUpdatedAt || nowIso });
    broadcastTabChange(storeName, 'put', item.id);

    const mode = getBackendMode();
    if (mode === 'browser_only') return;

    const op = { type: 'put', store: storeName, id: item.id, item: clean, ts: clean._syncUpdatedAt };
    addQueueOp(op);
    flushQueue().then((ok) => {
      if (ok) {
        statusState.state = 'connected';
        statusState.lastSyncAt = new Date().toISOString();
        emitStatusEvent();
      }
    });
  }

  function enqueuePutMany(storeName, items) {
    if (!Array.isArray(items) || items.length === 0) return;
    const syncable = items.filter((it) => it && it.id && !isDefaultUneditedBuiltin(storeName, it));
    if (syncable.length === 0) return;
    broadcastTabChange(storeName, 'putMany', '');

    const mode = getBackendMode();
    if (mode === 'browser_only') return;

    const nowIso = new Date().toISOString();
    syncable.forEach((item) => {
      const clean = stripNonJsonBlobs({ ...item, _syncUpdatedAt: item._syncUpdatedAt || nowIso });
      addQueueOp({ type: 'put', store: storeName, id: item.id, item: clean, ts: clean._syncUpdatedAt });
    });
    flushQueue().then((ok) => {
      if (ok) {
        statusState.state = 'connected';
        statusState.lastSyncAt = new Date().toISOString();
        emitStatusEvent();
      }
    });
  }

  function enqueueDelete(storeName, id) {
    if (!id) return;
    broadcastTabChange(storeName, 'delete', id);

    const mode = getBackendMode();
    if (mode === 'browser_only') return;

    addQueueOp({ type: 'delete', store: storeName, id, ts: new Date().toISOString() });
    flushQueue().then((ok) => {
      if (ok) {
        statusState.state = 'connected';
        statusState.lastSyncAt = new Date().toISOString();
        emitStatusEvent();
      }
    });
  }

  async function handleRtdbStreamPayload(rawEvent) {
    try {
      const msg = JSON.parse(rawEvent.data);
      const path = String(msg?.path || '');
      const data = msg?.data;
      if (!path) return;

      if (path === '/') {
        const changed = await mergeRemoteSnapshot(data || {}, { pushMissingLocal: false });
        if (changed.length > 0) emitSyncEvent({ changedStores: changed, source: 'rtdb_stream' });
        return;
      }

      const parts = path.split('/').filter(Boolean);
      if (parts[0] === 'stores' && parts[1]) {
        const storeName = parts[1];
        if (!NS.db.STORES.some((s) => s.name === storeName)) return;
        if (parts[2] && data && typeof data === 'object' && data.id) {
          const localItem = await NS.db.getById(storeName, data.id);
          const lTs = recordTimestamp(localItem);
          const rTs = recordTimestamp(data);
          if (!localItem || rTs > lTs) {
            await NS.db.put(storeName, mergePreservingLocalBlobs(localItem, data), { _fromSync: true });
            await deduplicateLocalRecords({ pushFixes: false });
            emitSyncEvent({ changedStores: [storeName], source: 'rtdb_stream' });
          }
        } else if (!parts[2] && data && typeof data === 'object') {
          const changed = await mergeRemoteSnapshot({ stores: { [storeName]: data } }, { pushMissingLocal: false });
          if (changed.length > 0) emitSyncEvent({ changedStores: changed, source: 'rtdb_stream' });
        }
      } else if (parts[0] === 'deletions' && parts[1] && parts[2] && data && data.id) {
        const storeName = parts[1];
        const localItem = await NS.db.getById(storeName, data.id);
        if (localItem) {
          const lTs = recordTimestamp(localItem);
          if (!lTs || String(data.deletedAt || '') >= lTs) {
            await NS.db.remove(storeName, data.id, { _fromSync: true });
            emitSyncEvent({ changedStores: [storeName], source: 'rtdb_stream' });
          }
        }
      }
      statusState.state = 'connected';
      statusState.lastSyncAt = new Date().toISOString();
      emitStatusEvent();
    } catch (_e) {}
  }

  function restartRealtimeTransport() {
    if (rtdbEventSource) {
      try { rtdbEventSource.close(); } catch (_e) {}
      rtdbEventSource = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    const mode = getBackendMode();
    if (mode === 'rtdb' && typeof EventSource !== 'undefined') {
      const cfg = getConfig();
      try {
        rtdbEventSource = new EventSource(`${cfg.databaseURL}/${cfg.rootPath}.json`);
        rtdbEventSource.addEventListener('put', handleRtdbStreamPayload);
        rtdbEventSource.addEventListener('patch', handleRtdbStreamPayload);
        rtdbEventSource.onerror = () => {
          statusState.state = navigator.onLine === false ? 'offline' : 'error';
          emitStatusEvent();
        };
      } catch (_e) {}
    }

    if (mode !== 'browser_only') {
      pollTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        pullNow({ silent: true });
      }, POLL_INTERVAL_MS);
    }
  }

  async function saveConfig(nextCfg = {}) {
    const clean = {
      databaseURL: String(nextCfg.databaseURL || '').trim().replace(/\/+$/, ''),
      projectId: String(nextCfg.projectId || '').trim(),
      apiKey: String(nextCfg.apiKey || '').trim(),
      authDomain: String(nextCfg.authDomain || '').trim(),
      rootPath: String(nextCfg.rootPath || 'silansia_central').trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'silansia_central'
    };
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(clean));
    restartRealtimeTransport();
    const res = await pullNow({ silent: false });
    return res;
  }

  async function clearConfigOverride() {
    localStorage.removeItem(CONFIG_STORAGE_KEY);
    restartRealtimeTransport();
    return pullNow({ silent: true });
  }

  async function testConnection(candidateCfg) {
    const testUrl = String(candidateCfg?.databaseURL || '').trim().replace(/\/+$/, '');
    const rootPath = String(candidateCfg?.rootPath || 'silansia_central').trim() || 'silansia_central';
    if (testUrl) {
      const res = await fetch(`${testUrl}/${rootPath}/_health.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: true, checkedAt: new Date().toISOString() })
      });
      if (!res.ok) {
        throw new Error(`Gagal terhubung ke Firebase RTDB (${res.status}). Periksa URL dan Rules database.`);
      }
      return { ok: true, mode: 'rtdb' };
    }
    const projectId = String(candidateCfg?.projectId || '').trim();
    const apiKey = String(candidateCfg?.apiKey || '').trim();
    if (projectId && apiKey) {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${encodeURIComponent(`${rootPath}_records`)}?pageSize=1&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (!res.ok && res.status !== 404) {
        throw new Error(`Gagal terhubung ke Cloud Firestore (${res.status}). Periksa Project ID, API Key, dan Rules.`);
      }
      return { ok: true, mode: 'firestore' };
    }
    throw new Error('Isi URL Firebase Realtime Database atau Project ID + API Key Firestore terlebih dahulu.');
  }

  function start() {
    if (started) return;
    started = true;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        broadcastChannel = new BroadcastChannel('silansia_sync_v1');
        broadcastChannel.onmessage = (ev) => {
          const d = ev?.data || {};
          if (d.store) emitSyncEvent({ changedStores: [d.store], source: 'tab' });
        };
      } catch (_e) {}
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (ev) => {
        if (ev.key === TAB_PING_KEY && ev.newValue) {
          try {
            const d = JSON.parse(ev.newValue);
            if (d.store) emitSyncEvent({ changedStores: [d.store], source: 'tab' });
          } catch (_e) {}
        }
      });
      window.addEventListener('online', () => {
        pullNow({ silent: true });
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          pullNow({ silent: true });
        }
      });
    }

    probeLocalServer().then(() => {
      restartRealtimeTransport();
      pullNow({ silent: true });
    });
  }

  NS.sync = {
    start,
    pullNow,
    flushQueue,
    enqueuePut,
    enqueuePutMany,
    enqueueDelete,
    mergeRemoteSnapshot,
    deduplicateLocalRecords,
    getConfig,
    saveConfig,
    clearConfigOverride,
    testConnection,
    getBackendMode,
    isCloudConfigured,
    getStatus: () => ({ ...statusState, mode: getBackendMode(), pendingCount: loadQueue().length })
  };
})();
