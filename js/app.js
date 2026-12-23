(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});
  const LARGE_TEXT_KEY = 'silansia_large_text';
  const SIDE_PANEL_KEY = 'silansia_hide_side_dash';

  let currentRoute = 'dashboard';
  let largeTextEnabled = localStorage.getItem(LARGE_TEXT_KEY) === '1';
  let hideSideDashboard = localStorage.getItem(SIDE_PANEL_KEY) === '1';
  let syncRefreshTimer = null;

  function syncBadgeMeta(st) {
    const mode = st?.mode || (NS.sync ? NS.sync.getBackendMode() : 'browser_only');
    const state = st?.state || 'idle';
    if (mode === 'rtdb' || mode === 'firestore') {
      if (state === 'offline') return { cls: 'badge-kuning', text: 'Cloud Offline (Antre)' };
      if (state === 'error') return { cls: 'badge-merah', text: 'Cloud Error — Cek Pengaturan' };
      if (state === 'syncing') return { cls: 'badge-info', text: 'Menyinkronkan...' };
      return { cls: 'badge-hijau', text: mode === 'rtdb' ? 'Cloud Firebase RTDB Aktif' : 'Cloud Firestore Aktif' };
    }
    if (mode === 'local_server') {
      return { cls: 'badge-hijau', text: 'Database Server Lokal Aktif' };
    }
    return { cls: 'badge-neutral', text: 'Sinkronisasi Lokal (Atur Cloud)' };
  }

  function openSyncModal(onSynced) {
    if (!NS.sync) return;
    const cfg = NS.sync.getConfig();
    const st = NS.sync.getStatus();
    const meta = syncBadgeMeta(st);

    NS.ui.openModal({
      title: 'Sinkronisasi Database Terpusat Antarpetugas (Firebase)',
      bodyHtml: `
        <div class="stack-md">
          <div class="alert-box info">
            Hubungkan seluruh perangkat petugas/kader ke <strong>satu database Firebase yang sama</strong> agar data lansia, pemeriksaan, dan rekapitulasi tersinkronisasi otomatis.
            Data lama di perangkat ini tetap aman dan otomatis digabungkan tanpa menghapus data sebelumnya.
          </div>

          <div class="row-between" style="padding:10px 12px;border:1px solid var(--color-border);border-radius:var(--radius-sm);">
            <div>
              <strong>Status Saat Ini:</strong> <span class="badge ${meta.cls}">${NS.utils.escapeHtml(meta.text)}</span>
              ${st.lastSyncAt ? `<div style="font-size:0.78rem;color:var(--color-text-muted);margin-top:4px;">Sinkron terakhir: ${NS.utils.formatTimeHHMM(st.lastSyncAt)}</div>` : ''}
              ${st.lastError ? `<div style="font-size:0.78rem;color:var(--color-merah);margin-top:2px;">${NS.utils.escapeHtml(st.lastError)}</div>` : ''}
            </div>
            <button type="button" class="btn btn-soft btn-sm" id="sync-btn-now">Sinkronkan Sekarang</button>
          </div>

          <form id="form-sync-cfg" class="stack-md">
            <div class="form-group">
              <label class="form-label">URL Firebase Realtime Database (Direkomendasikan)</label>
              <input class="form-input" name="databaseURL" value="${NS.utils.escapeHtml(cfg.databaseURL || '')}" placeholder="https://nama-project-default-rtdb.asia-southeast1.firebasedatabase.app" />
              <span class="form-hint">Atau kosongkan jika memakai Cloud Firestore di bawah.</span>
            </div>

            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Firestore Project ID (Opsional)</label>
                <input class="form-input" name="projectId" value="${NS.utils.escapeHtml(cfg.projectId || '')}" placeholder="contoh-project-id" />
              </div>
              <div class="form-group">
                <label class="form-label">Firestore Web API Key (Opsional)</label>
                <input class="form-input" name="apiKey" value="${NS.utils.escapeHtml(cfg.apiKey || '')}" placeholder="AIzaSy..." />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Namespace Database Bersama</label>
              <input class="form-input" name="rootPath" value="${NS.utils.escapeHtml(cfg.rootPath || 'silansia_central')}" placeholder="silansia_central" />
              <span class="form-hint">Semua petugas harus memakai namespace yang sama (bawaan: <code>silansia_central</code>).</span>
            </div>

            <div class="row-wrap" style="justify-content:space-between;">
              <button type="button" class="btn btn-secondary btn-sm" id="sync-btn-test">Uji Koneksi</button>
              <div class="row-wrap">
                <button type="button" class="btn btn-secondary btn-sm" id="sync-btn-reset">Reset Pengaturan Perangkat</button>
                <button type="submit" class="btn btn-primary">Simpan &amp; Sinkronkan</button>
              </div>
            </div>
          </form>
        </div>
      `,
      onMount: (bodyEl) => {
        const form = bodyEl.querySelector('#form-sync-cfg');
        const readForm = () => {
          const fd = new FormData(form);
          return {
            databaseURL: String(fd.get('databaseURL') || '').trim(),
            projectId: String(fd.get('projectId') || '').trim(),
            apiKey: String(fd.get('apiKey') || '').trim(),
            rootPath: String(fd.get('rootPath') || 'silansia_central').trim() || 'silansia_central'
          };
        };

        bodyEl.querySelector('#sync-btn-now').onclick = async () => {
          const res = await NS.sync.pullNow({ silent: false });
          if (res.ok) {
            NS.ui.toast('Sinkronisasi data selesai!', 'success');
            NS.ui.closeModal();
            if (typeof onSynced === 'function') onSynced();
          }
        };

        bodyEl.querySelector('#sync-btn-test').onclick = async () => {
          try {
            const res = await NS.sync.testConnection(readForm());
            NS.ui.toast(`Koneksi ${res.mode.toUpperCase()} berhasil!`, 'success');
          } catch (err) {
            NS.ui.toast(err.message, 'error');
          }
        };

        bodyEl.querySelector('#sync-btn-reset').onclick = async () => {
          await NS.sync.clearConfigOverride();
          NS.ui.toast('Pengaturan sinkronisasi perangkat dikembalikan ke bawaan aplikasi.', 'info');
          NS.ui.closeModal();
          if (typeof onSynced === 'function') onSynced();
        };

        form.onsubmit = async (ev) => {
          ev.preventDefault();
          const res = await NS.sync.saveConfig(readForm());
          if (res.ok) {
            NS.ui.toast('Database terpusat tersambung & data berhasil disinkronkan!', 'success');
            NS.ui.closeModal();
            if (typeof onSynced === 'function') onSynced();
          }
        };
      }
    });
  }

  NS.app = { openSyncModal };

  const PETUGAS_NAV = [
    { key: 'dashboard', label: 'Dashboard', icon: 'home', view: 'petugasDashboard' },
    { key: 'lansia', label: 'Data Lansia', icon: 'users', view: 'petugasLansia' },
    { key: 'pemeriksaan', label: 'Pencatatan Pemeriksaan', icon: 'stethoscope', view: 'petugasPemeriksaan' },
    { key: 'grafik', label: 'Grafik Kesehatan Lansia', icon: 'chart', view: 'petugasGrafik' },
    { key: 'kehadiran', label: 'Kehadiran Posyandu', icon: 'calendar', view: 'petugasKehadiran' },
    { key: 'evaluasi', label: 'Evaluasi Harian Lansia', icon: 'clipboard', view: 'petugasEvaluasi' },
    { key: 'konsultasi', label: 'Pesan dan Konsultasi', icon: 'chat', view: 'petugasKonsultasi' },
    { key: 'edukasi', label: 'Edukasi Kesehatan', icon: 'video', view: 'petugasEdukasi' },
    { key: 'laporan', label: 'Laporan dan Unduh Excel', icon: 'excel', view: 'petugasLaporan' }
  ];

  // Rute pendukung petugas yang tetap dapat dibuka dari tautan cepat (mis. Tindak Lanjut & Jadwal)
  const PETUGAS_EXTRA_ROUTES = {
    tindaklanjut: { key: 'tindaklanjut', label: 'Tindak Lanjut & Rujukan', icon: 'bell', view: 'petugasTindakLanjut' },
    jadwal: { key: 'jadwal', label: 'Jadwal Posyandu', icon: 'calendar', view: 'petugasJadwal' }
  };

  const LANSIA_NAV = [
    { key: 'dashboard', label: 'Beranda', icon: 'home', view: 'lansiaDashboard' },
    { key: 'profil', label: 'Profil Saya', icon: 'user', view: 'lansiaProfil' },
    { key: 'grafik', label: 'Grafik Kesehatan', icon: 'chart', view: 'lansiaGrafik' },
    { key: 'edukasi', label: 'Edukasi Kesehatan', icon: 'video', view: 'lansiaEdukasi' },
    {
      key: 'selfcare',
      label: 'Perawatan Diri',
      icon: 'heart',
      view: 'lansiaSelfCare',
      children: [
        { key: 'selfcare-maintenance', label: 'Menjaga Kesehatan Harian', tab: 'maintenance' },
        { key: 'selfcare-monitoring', label: 'Memantau Kondisi Badan', tab: 'monitoring' },
        { key: 'selfcare-management', label: 'Tindakan Saat Ada Keluhan', tab: 'management' },
        { key: 'selfcare-confidence', label: 'Keyakinan Merawat Diri', tab: 'confidence' }
      ]
    },
    { key: 'evaluasi', label: 'Evaluasi Kesehatan Harian', icon: 'clipboard', view: 'lansiaEvaluasi' },
    { key: 'konsultasi', label: 'Konsultasi Kesehatan', icon: 'chat', view: 'lansiaKonsultasi' },
    { key: 'pemeriksaan', label: 'Riwayat Pemeriksaan', icon: 'stethoscope', view: 'lansiaPemeriksaan' }
  ];

  const LANSIA_EXTRA_NAV = [
    { key: 'games', label: 'Asah Otak', icon: 'brain', view: 'lansiaGames' },
    { key: 'keamanan', label: 'Keamanan Rumah', icon: 'shield', view: 'lansiaKeamanan' }
  ];

  async function renderPetugasShell(root, session, params = {}) {
    NS.auth.assertRole(session, 'petugas');
    document.body.classList.remove('portal-lansia', 'elderly-large-text');

    const navItem = PETUGAS_NAV.find((n) => n.key === currentRoute)
      || PETUGAS_EXTRA_ROUTES[currentRoute]
      || PETUGAS_NAV[0];
    currentRoute = navItem.key;

    let openConsultCount = 0;
    try {
      const allConsults = await NS.db.getAll('consultations');
      openConsultCount = allConsults.filter((c) => c.status === 'terkirim').length;
    } catch (_e) {}

    root.innerHTML = `
      <div class="petugas-shell">
        <div class="mobile-backdrop" id="ptg-backdrop"></div>
        <aside class="sidebar" id="ptg-sidebar" aria-label="Menu Petugas Kesehatan">
          <div class="sidebar-brand">
            <div class="brand-mark" style="width:40px;height:40px;font-size:1.1rem;">SL</div>
            <div>
              <h2>SILANSIA</h2>
              <small>Portal Kader &amp; Petugas</small>
            </div>
          </div>

          <nav class="sidebar-nav">
            ${PETUGAS_NAV.map((n) => `
              <button type="button" class="nav-btn ${n.key === currentRoute ? 'active' : ''}" data-route="${n.key}">
                ${NS.icons.svg(n.icon, 20)}
                <span>${NS.utils.escapeHtml(n.label)}</span>
                ${n.key === 'konsultasi' && openConsultCount > 0 ? `<span class="nav-badge-count">${openConsultCount}</span>` : ''}
              </button>
            `).join('')}

            <div class="nav-section-label">Fitur Pendukung</div>
            <button type="button" class="nav-btn ${currentRoute === 'tindaklanjut' ? 'active' : ''}" data-route="tindaklanjut">
              ${NS.icons.svg('bell', 20)}
              <span>Tindak Lanjut &amp; Rujukan</span>
            </button>
          </nav>

          <div class="sidebar-footer">
            <div style="font-size:0.88rem;font-weight:700;color:#fff;">${NS.utils.escapeHtml(session.nama)}</div>
            <div style="font-size:0.78rem;color:#99f6e4;margin-bottom:10px;">${NS.utils.escapeHtml(session.jabatan || 'Petugas')}</div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-logout" style="width:100%;">
              ${NS.icons.withLabel('logout', 'Keluar Akun', 18)}
            </button>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="btn btn-secondary btn-sm mobile-menu-btn" id="btn-toggle-sidebar" aria-label="Buka menu navigasi">
                ${NS.icons.withLabel('menu', 'Menu', 20)}
              </button>
              <strong style="color:var(--color-primary);display:inline-flex;align-items:center;gap:8px;">
                ${NS.icons.svg(navItem.icon, 22)}
                <span>${NS.utils.escapeHtml(navItem.label)}</span>
              </strong>
            </div>
            <div class="row-wrap">
              <button type="button" class="badge ${syncBadgeMeta(NS.sync?.getStatus()).cls}" id="btn-topbar-sync" style="cursor:pointer;" title="Klik untuk melihat status atau mengatur sinkronisasi antarpetugas">
                🔄 ${NS.utils.escapeHtml(syncBadgeMeta(NS.sync?.getStatus()).text)}
              </button>
              <span class="badge badge-info">${NS.utils.escapeHtml(session.puskesmas || 'Posbindu Terpadu')}</span>
            </div>
          </header>
          <main class="page-content" id="ptg-page"></main>
        </div>
      </div>
    `;

    const sidebar = root.querySelector('#ptg-sidebar');
    const backdrop = root.querySelector('#ptg-backdrop');
    const toggleDrawer = (open) => {
      sidebar.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
    };
    root.querySelector('#btn-toggle-sidebar').onclick = () => toggleDrawer(!sidebar.classList.contains('open'));
    backdrop.onclick = () => toggleDrawer(false);

    root.querySelector('#btn-logout').onclick = () => {
      NS.audio.stop();
      NS.auth.logout();
      currentRoute = 'dashboard';
      bootRender();
    };

    const navigate = (routeKey, navParams = {}) => {
      currentRoute = routeKey;
      toggleDrawer(false);
      renderPetugasShell(root, session, navParams);
    };

    root.querySelectorAll('[data-route]').forEach((b) => {
      b.onclick = () => navigate(b.getAttribute('data-route'));
    });

    const syncBtn = root.querySelector('#btn-topbar-sync');
    if (syncBtn) {
      syncBtn.onclick = () => openSyncModal(() => renderPetugasShell(root, session, params));
    }

    const pageEl = root.querySelector('#ptg-page');
    const viewModule = NS.views[navItem.view];
    await viewModule.render(pageEl, { session, navigate }, params);
  }

  function resolveLansiaRoute(routeKey, params = {}) {
    if (routeKey && routeKey.startsWith('selfcare-')) {
      const sub = routeKey.replace('selfcare-', '');
      return {
        navKey: 'selfcare',
        subKey: routeKey,
        viewName: 'lansiaSelfCare',
        label: 'Perawatan Diri',
        icon: 'heart',
        mergedParams: { ...params, initialTab: sub }
      };
    }
    const found = LANSIA_NAV.find((n) => n.key === routeKey) || LANSIA_EXTRA_NAV.find((n) => n.key === routeKey) || LANSIA_NAV[0];
    const subKey = found.key === 'selfcare'
      ? `selfcare-${params.initialTab || 'maintenance'}`
      : found.key;
    return {
      navKey: found.key,
      subKey,
      viewName: found.view,
      label: found.label,
      icon: found.icon,
      mergedParams: params
    };
  }

  async function renderLansiaShell(root, session, params = {}) {
    NS.auth.assertRole(session, 'lansia');
    document.body.classList.add('portal-lansia');
    document.body.classList.toggle('elderly-large-text', largeTextEnabled);

    const resolved = resolveLansiaRoute(currentRoute, params);
    currentRoute = resolved.subKey;

    root.innerHTML = `
      <div class="lansia-shell">
        <div class="mobile-backdrop" id="lns-backdrop"></div>
        <aside class="lansia-sidebar" id="lns-sidebar" aria-label="Menu Akun Lansia">
          <div class="sidebar-brand">
            <div class="brand-mark" style="width:44px;height:44px;font-size:1.15rem;">SL</div>
            <div>
              <h2>SILANSIA</h2>
              <small>Menu Kesehatan Lansia</small>
            </div>
          </div>

          <nav class="sidebar-nav">
            ${LANSIA_NAV.map((n) => {
              const isActive = n.key === resolved.navKey;
              const childrenHtml = n.children ? `
                <div class="nav-submenu">
                  ${n.children.map((ch) => `
                    <button type="button" class="nav-sub-btn ${resolved.subKey === ch.key ? 'active' : ''}" data-route="${ch.key}">
                      <span>•</span>
                      <span>${NS.utils.escapeHtml(ch.label)}</span>
                    </button>
                  `).join('')}
                </div>
              ` : '';
              return `
                <button type="button" class="nav-btn ${isActive ? 'active' : ''}" data-route="${n.key}">
                  ${NS.icons.svg(n.icon, 22)}
                  <span>${NS.utils.escapeHtml(n.label)}</span>
                </button>
                ${childrenHtml}
              `;
            }).join('')}

            <div class="nav-section-label">Aktivitas Pendukung</div>
            ${LANSIA_EXTRA_NAV.map((n) => `
              <button type="button" class="nav-btn ${n.key === resolved.navKey ? 'active' : ''}" data-route="${n.key}">
                ${NS.icons.svg(n.icon, 22)}
                <span>${NS.utils.escapeHtml(n.label)}</span>
              </button>
            `).join('')}
          </nav>

          <div class="sidebar-footer">
            <div style="font-size:0.95rem;font-weight:700;color:#fff;">${NS.utils.escapeHtml(session.nama)}</div>
            <div style="font-size:0.84rem;color:#99f6e4;margin-bottom:10px;">
              Usia ${session.usia} Tahun • ${NS.utils.escapeHtml(session.posbindu || 'Posbindu')}
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-logout" style="width:100%;">
              ${NS.icons.withLabel('logout', 'Keluar Akun', 18)}
            </button>
          </div>
        </aside>

        <div class="lansia-main-wrap">
          <header class="lansia-header">
            <div class="row-wrap">
              <button type="button" class="btn btn-secondary btn-sm mobile-menu-btn" id="btn-toggle-lns-sidebar" aria-label="Buka menu">
                ${NS.icons.withLabel('menu', 'Menu', 22)}
              </button>
              <strong style="font-size:var(--text-lg);color:var(--color-primary);display:inline-flex;align-items:center;gap:8px;">
                ${NS.icons.svg(resolved.icon, 24)}
                <span>${NS.utils.escapeHtml(resolved.label)}</span>
              </strong>
            </div>

            <div class="row-wrap">
              <button type="button" class="btn btn-soft btn-sm" id="btn-toggle-side-dash">
                ${NS.icons.withLabel('chart', hideSideDashboard ? 'Tampilkan Ringkasan' : 'Sembunyikan Ringkasan', 18)}
              </button>
              <button type="button" class="btn btn-soft btn-sm" id="btn-toggle-text">
                ${NS.icons.withLabel('textSize', largeTextEnabled ? 'Teks Normal' : 'Perbesar Teks', 18)}
              </button>
            </div>
          </header>

          <div class="lansia-workspace ${hideSideDashboard ? 'side-hidden' : ''}" id="lns-workspace">
            <main class="lansia-content" id="lns-page"></main>
            <aside class="lansia-side-dashboard" id="lns-side-dashboard" aria-label="Ringkasan Kesehatan Lansia"></aside>
          </div>
        </div>
      </div>
    `;

    const sidebar = root.querySelector('#lns-sidebar');
    const backdrop = root.querySelector('#lns-backdrop');
    const toggleDrawer = (open) => {
      sidebar.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
    };
    root.querySelector('#btn-toggle-lns-sidebar').onclick = () => toggleDrawer(!sidebar.classList.contains('open'));
    backdrop.onclick = () => toggleDrawer(false);

    root.querySelector('#btn-toggle-text').onclick = () => {
      largeTextEnabled = !largeTextEnabled;
      localStorage.setItem(LARGE_TEXT_KEY, largeTextEnabled ? '1' : '0');
      renderLansiaShell(root, session, params);
    };

    root.querySelector('#btn-toggle-side-dash').onclick = () => {
      hideSideDashboard = !hideSideDashboard;
      localStorage.setItem(SIDE_PANEL_KEY, hideSideDashboard ? '1' : '0');
      renderLansiaShell(root, session, params);
    };

    root.querySelector('#btn-logout').onclick = () => {
      NS.audio.stop();
      NS.audio.stopSpeech();
      NS.auth.logout();
      currentRoute = 'dashboard';
      bootRender();
    };

    const navigate = (routeKey, navParams = {}) => {
      NS.audio.stopSpeech();
      currentRoute = routeKey;
      toggleDrawer(false);
      renderLansiaShell(root, session, navParams);
    };

    root.querySelectorAll('[data-route]').forEach((b) => {
      b.onclick = () => navigate(b.getAttribute('data-route'));
    });

    const pageEl = root.querySelector('#lns-page');
    const sideEl = root.querySelector('#lns-side-dashboard');
    const viewModule = NS.views[resolved.viewName];
    await Promise.all([
      viewModule.render(pageEl, { session, navigate }, resolved.mergedParams),
      NS.views.lansiaDashboard && typeof NS.views.lansiaDashboard.renderSideSummary === 'function'
        ? NS.views.lansiaDashboard.renderSideSummary(sideEl, { session, navigate })
        : Promise.resolve()
    ]);
  }

  async function bootRender() {
    const root = document.getElementById('app');
    const user = await NS.auth.getCurrentUser();
    if (!user) {
      document.body.classList.remove('portal-lansia', 'elderly-large-text');
      await NS.views.login.render(root, () => {
        currentRoute = 'dashboard';
        bootRender();
      });
      return;
    }

    if (user.role === 'petugas') {
      await renderPetugasShell(root, user);
    } else {
      await renderLansiaShell(root, user);
    }
  }

  function isSafeToAutoRefresh() {
    const modalRoot = document.getElementById('modal-root');
    if (modalRoot && !modalRoot.classList.contains('hidden')) return false;
    const activeEl = document.activeElement;
    if (activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName)) return false;
    if (document.body.classList.contains('portal-lansia') && currentRoute === 'edukasi') return false;
    return true;
  }

  async function init() {
    try {
      await NS.db.open();
      await NS.seed.ensureSeeded();
      if (NS.sync && typeof NS.sync.start === 'function') {
        NS.sync.start();
        if (NS.sync.isCloudConfigured && NS.sync.isCloudConfigured()) {
          await Promise.race([
            NS.sync.pullNow({ silent: true }),
            new Promise((resolve) => setTimeout(resolve, 1800))
          ]);
        }
      }

      window.addEventListener('silansia:sync-status', (ev) => {
        const btn = document.getElementById('btn-topbar-sync');
        if (btn && ev?.detail) {
          const meta = syncBadgeMeta(ev.detail);
          btn.className = `badge ${meta.cls}`;
          btn.textContent = `🔄 ${meta.text}`;
        }
      });

      window.addEventListener('silansia:synced', () => {
        if (!isSafeToAutoRefresh()) return;
        if (syncRefreshTimer) clearTimeout(syncRefreshTimer);
        syncRefreshTimer = setTimeout(() => {
          if (isSafeToAutoRefresh()) bootRender();
        }, 250);
      });

      await bootRender();
    } catch (err) {
      const root = document.getElementById('app');
      root.innerHTML = `
        <div class="boot-loader">
          <div class="alert-box merah" style="max-width:520px;">
            <strong>Terjadi kesalahan saat memuat SILANSIA:</strong><br>
            ${NS.utils.escapeHtml(err.message || err)}
          </div>
        </div>
      `;
    }
  }

  window.addEventListener('DOMContentLoaded', init);
})();
