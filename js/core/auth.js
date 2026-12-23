(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});
  const SESSION_KEY = 'silansia_session_v1';
  const LOGIN_HISTORY_KEY = 'silansia_login_history_v1';

  async function hashText(text) {
    const raw = String(text || '');
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        const buf = new TextEncoder().encode(raw);
        const digest = await window.crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch (_err) {
        // Fallback for non-secure context (e.g. file://)
      }
    }
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  function saveSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    try {
      const history = getLoginHistory();
      const entry = {
        role: session.role,
        userId: session.userId,
        nama: session.nama,
        tanggalLahir: session.tanggalLahir || '',
        alamat: session.alamat || '',
        username: session.role === 'petugas' ? session.username || '' : '',
        loginAt: session.loginAt || new Date().toISOString()
      };
      const next = [entry, ...history.filter((h) => !(h.role === entry.role && h.userId === entry.userId))].slice(0, 5);
      localStorage.setItem(LOGIN_HISTORY_KEY, JSON.stringify(next));
    } catch (_e) {}
  }

  function getLoginHistory() {
    try {
      const raw = localStorage.getItem(LOGIN_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  function removeFromLoginHistory(role, userId) {
    try {
      const next = getLoginHistory().filter((h) => !(h.role === role && h.userId === userId));
      localStorage.setItem(LOGIN_HISTORY_KEY, JSON.stringify(next));
    } catch (_e) {}
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  async function loginPetugas(username, password) {
    const uname = NS.utils.normalizeText(username);
    if (!uname || !password) {
      throw new Error('Username dan kata sandi wajib diisi.');
    }
    if (NS.sync && typeof NS.sync.isCloudConfigured === 'function' && NS.sync.isCloudConfigured()) {
      await NS.sync.pullNow({ silent: true });
    }
    const allPetugas = await NS.db.getAll('users_petugas');
    if (allPetugas.length === 0) {
      throw new Error('Belum ada akun petugas terdaftar. Silakan buka menu Daftar Petugas untuk membuat akun.');
    }
    const user = allPetugas.find((u) => NS.utils.normalizeText(u.username) === uname);
    if (!user) {
      throw new Error('Akun petugas tidak ditemukan.');
    }
    const pwdHash = await hashText(password);
    if (user.passwordHash !== pwdHash) {
      throw new Error('Kata sandi petugas salah.');
    }
    const session = {
      role: 'petugas',
      userId: user.id,
      nama: user.nama,
      username: user.username,
      jabatan: user.jabatan,
      puskesmas: user.puskesmas,
      noHp: user.noHp || '',
      loginAt: new Date().toISOString()
    };
    saveSession(session);
    return session;
  }

  async function loginLansia({ nama, tanggalLahir, alamat }) {
    const normNama = NS.utils.normalizeText(nama);
    const dob = String(tanggalLahir || '').trim().slice(0, 10);
    const normAlamat = NS.utils.normalizeText(alamat);

    if (!normNama || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !normAlamat) {
      throw new Error('Mohon lengkapi Nama, Tanggal Lahir, dan Alamat untuk masuk.');
    }

    if (NS.sync && typeof NS.sync.isCloudConfigured === 'function' && NS.sync.isCloudConfigured()) {
      await NS.sync.pullNow({ silent: true });
    }

    const profiles = await NS.db.getAll('lansia_profiles');
    const activeProfiles = profiles.filter((p) => p.statusAktif !== false);
    if (activeProfiles.length === 0) {
      throw new Error('Belum ada data lansia terdaftar di perangkat ini. Silakan pilih menu Daftar Lansia terlebih dahulu.');
    }

    // Cocokkan berdasarkan nama, tanggal lahir (persis YYYY-MM-DD), dan alamat (utamakan kecocokan persis)
    const isMatch = (p, strict) => {
      const pNama = NS.utils.normalizeText(p.nama);
      const pDob = String(p.tanggalLahir || '').trim().slice(0, 10);
      const pAlamat = NS.utils.normalizeText(p.alamat);

      if (pDob !== dob) return false;
      if (strict) {
        return pNama === normNama && pAlamat === normAlamat;
      }
      const namaCocok =
        pNama === normNama ||
        (normNama.length >= 4 && pNama.includes(normNama)) ||
        (pNama.length >= 4 && normNama.includes(pNama));
      const alamatCocok =
        pAlamat === normAlamat ||
        (normAlamat.length >= 3 && pAlamat.includes(normAlamat)) ||
        (pAlamat.length >= 3 && normAlamat.includes(pAlamat));

      return namaCocok && alamatCocok;
    };

    const exactMatch =
      activeProfiles.find((p) => isMatch(p, true)) ||
      activeProfiles.find((p) => isMatch(p, false));

    if (!exactMatch) {
      throw new Error('Data lansia tidak ditemukan. Periksa kembali Nama, Tanggal Lahir, dan Alamat Anda, atau hubungi Petugas Posbindu.');
    }

    const session = {
      role: 'lansia',
      userId: exactMatch.id,
      nama: exactMatch.nama,
      tanggalLahir: exactMatch.tanggalLahir,
      usia: NS.utils.calcAge(exactMatch.tanggalLahir, exactMatch.usia),
      alamat: exactMatch.alamat,
      posbindu: exactMatch.posbindu,
      loginAt: new Date().toISOString()
    };
    saveSession(session);
    return session;
  }

  async function registerPetugas({ nama, jabatan, puskesmas, noHp = '', username, password, confirmPassword }) {
    const cleanNama = String(nama || '').trim();
    const cleanJabatan = String(jabatan || 'Petugas Posbindu').trim();
    const cleanPuskesmas = String(puskesmas || 'Posbindu Terpadu').trim();
    const cleanNoHp = String(noHp || '').trim();
    const rawUname = String(username || '').trim().toLowerCase();
    const normUname = NS.utils.normalizeText(rawUname);

    if (!cleanNama || !normUname || !password) {
      throw new Error('Nama lengkap, username, dan kata sandi wajib diisi.');
    }
    if (rawUname.length < 3 || /\s/.test(rawUname)) {
      throw new Error('Username minimal 3 huruf/angka dan tidak boleh memakai spasi.');
    }
    if (String(password).length < 5) {
      throw new Error('Kata sandi minimal 5 karakter.');
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      throw new Error('Kata sandi dan ulangi kata sandi tidak sama.');
    }

    if (NS.sync && typeof NS.sync.isCloudConfigured === 'function' && NS.sync.isCloudConfigured()) {
      await NS.sync.pullNow({ silent: true });
    }

    const allPetugas = await NS.db.getAll('users_petugas');
    const duplicate = allPetugas.find((u) => NS.utils.normalizeText(u.username) === normUname);
    if (duplicate) {
      throw new Error('Username tersebut sudah terdaftar. Silakan masuk atau gunakan username lain.');
    }

    const passwordHash = await hashText(password);
    const record = {
      id: NS.utils.uid('ptg'),
      username: rawUname,
      nama: cleanNama,
      jabatan: cleanJabatan,
      puskesmas: cleanPuskesmas,
      noHp: cleanNoHp,
      passwordHash,
      createdAt: new Date().toISOString()
    };
    await NS.db.put('users_petugas', record);

    const session = {
      role: 'petugas',
      userId: record.id,
      nama: record.nama,
      username: record.username,
      jabatan: record.jabatan,
      puskesmas: record.puskesmas,
      noHp: record.noHp,
      loginAt: new Date().toISOString()
    };
    saveSession(session);
    return session;
  }

  async function registerLansia({ nama, tempatLahir = '', tanggalLahir, jenisKelamin = 'P', alamat, posbindu, noHp, riwayatPenyakit, alergi }) {
    const cleanNama = String(nama || '').trim();
    const cleanTempatLahir = String(tempatLahir || '').trim();
    const dob = String(tanggalLahir || '').trim().slice(0, 10);
    const cleanAlamat = String(alamat || '').trim();
    const cleanPosbindu = String(posbindu || 'Posbindu Melati 1').trim();
    const cleanNoHp = String(noHp || '').trim();
    const normNama = NS.utils.normalizeText(cleanNama);

    if (!normNama || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !cleanAlamat) {
      throw new Error('Nama lengkap, tanggal lahir, dan alamat rumah wajib diisi.');
    }

    if (NS.sync && typeof NS.sync.isCloudConfigured === 'function' && NS.sync.isCloudConfigured()) {
      await NS.sync.pullNow({ silent: true });
    }

    const profiles = await NS.db.getAll('lansia_profiles');
    const existing = profiles.find((p) => {
      const pNama = NS.utils.normalizeText(p.nama);
      const pDob = String(p.tanggalLahir || '').trim().slice(0, 10);
      return p.statusAktif !== false && pNama === normNama && pDob === dob;
    });
    if (existing) {
      throw new Error('Nama dan tanggal lahir Anda sudah terdaftar. Silakan pindah ke menu Masuk.');
    }

    const riwayatArr = Array.isArray(riwayatPenyakit)
      ? riwayatPenyakit
      : String(riwayatPenyakit || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const usia = NS.utils.calcAge(dob, 60);
    const record = {
      id: NS.utils.uid('lns'),
      nama: cleanNama,
      tempatLahir: cleanTempatLahir,
      usia,
      tanggalLahir: dob,
      jenisKelamin: jenisKelamin === 'L' ? 'L' : 'P',
      alamat: cleanAlamat,
      posbindu: cleanPosbindu,
      noHp: cleanNoHp,
      riwayatPenyakit: riwayatArr,
      alergi: String(alergi || 'Tidak ada').trim() || 'Tidak ada',
      statusAktif: true,
      createdAt: new Date().toISOString()
    };
    await NS.db.put('lansia_profiles', record);

    const session = {
      role: 'lansia',
      userId: record.id,
      nama: record.nama,
      tanggalLahir: record.tanggalLahir,
      usia,
      alamat: record.alamat,
      posbindu: record.posbindu,
      loginAt: new Date().toISOString()
    };
    saveSession(session);
    return session;
  }

  async function getCurrentUser() {
    const sess = getSession();
    if (!sess) return null;
    if (sess.role === 'petugas') {
      const u = await NS.db.getById('users_petugas', sess.userId);
      return u
        ? {
            ...sess,
            nama: u.nama,
            username: u.username,
            jabatan: u.jabatan,
            puskesmas: u.puskesmas,
            noHp: u.noHp || '',
            profile: u
          }
        : null;
    }
    if (sess.role === 'lansia') {
      const p = await NS.db.getById('lansia_profiles', sess.userId);
      return p && p.statusAktif !== false
        ? {
            ...sess,
            nama: p.nama,
            tanggalLahir: p.tanggalLahir,
            usia: NS.utils.calcAge(p.tanggalLahir, p.usia),
            alamat: p.alamat,
            posbindu: p.posbindu,
            profile: p
          }
        : null;
    }
    return null;
  }

  async function updatePetugasContact(userId, { noHp, jabatan, puskesmas }) {
    const user = await NS.db.getById('users_petugas', userId);
    if (!user) throw new Error('Akun petugas tidak ditemukan.');
    const updated = {
      ...user,
      noHp: noHp !== undefined ? String(noHp || '').trim() : (user.noHp || ''),
      jabatan: jabatan ? String(jabatan).trim() : user.jabatan,
      puskesmas: puskesmas ? String(puskesmas).trim() : user.puskesmas
    };
    await NS.db.put('users_petugas', updated);
    const sess = getSession();
    if (sess && sess.userId === userId) {
      saveSession({ ...sess, noHp: updated.noHp, jabatan: updated.jabatan, puskesmas: updated.puskesmas });
    }
    return updated;
  }

  async function updateLansiaSelfProfile(lansiaId, { noHp, alamat, alergi, riwayatPenyakit }) {
    const profile = await NS.db.getById('lansia_profiles', lansiaId);
    if (!profile) throw new Error('Profil lansia tidak ditemukan.');
    const riwayatArr = Array.isArray(riwayatPenyakit)
      ? riwayatPenyakit
      : String(riwayatPenyakit || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const updated = {
      ...profile,
      noHp: noHp !== undefined ? String(noHp || '').trim() : (profile.noHp || ''),
      alamat: alamat && String(alamat).trim() ? String(alamat).trim() : profile.alamat,
      alergi: alergi !== undefined ? (String(alergi).trim() || 'Tidak ada') : profile.alergi,
      riwayatPenyakit: riwayatPenyakit !== undefined ? riwayatArr : (profile.riwayatPenyakit || [])
    };
    await NS.db.put('lansia_profiles', updated);
    const sess = getSession();
    if (sess && sess.userId === lansiaId) {
      saveSession({ ...sess, alamat: updated.alamat });
    }
    return updated;
  }

  function assertRole(session, expectedRole) {
    if (!session || session.role !== expectedRole) {
      throw new Error('Akses ditolak: Anda tidak memiliki izin untuk membuka halaman ini.');
    }
  }

  NS.auth = {
    hashText,
    getSession,
    getLoginHistory,
    removeFromLoginHistory,
    logout,
    loginPetugas,
    loginLansia,
    registerPetugas,
    registerLansia,
    getCurrentUser,
    updatePetugasContact,
    updateLansiaSelfProfile,
    assertRole
  };
})();
