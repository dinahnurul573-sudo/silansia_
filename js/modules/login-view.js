(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function render(container, onAuthenticated) {
    const [lansiaRows, petugasRows] = await Promise.all([
      NS.db.getAll('lansia_profiles'),
      NS.db.getAll('users_petugas')
    ]);
    const activeLansia = lansiaRows.filter((p) => p.statusAktif !== false);
    const activeLansiaCount = activeLansia.length;
    const petugasCount = petugasRows.length;
    const petugasMap = Object.fromEntries(petugasRows.map((u) => [u.id, u]));
    const lansiaMap = Object.fromEntries(activeLansia.map((p) => [p.id, p]));
    const rawHistory = NS.auth.getLoginHistory ? NS.auth.getLoginHistory() : [];
    const loginHistory = rawHistory
      .map((h) => {
        if (h.role === 'petugas') {
          const u = petugasMap[h.userId];
          return u ? { ...h, nama: u.nama, username: u.username } : null;
        }
        const p = lansiaMap[h.userId];
        return p ? { ...h, nama: p.nama, tanggalLahir: p.tanggalLahir, alamat: p.alamat } : null;
      })
      .filter(Boolean);

    let activeMode = (activeLansiaCount === 0 && petugasCount === 0) ? 'daftar' : 'masuk'; // 'masuk' | 'daftar'
    let activeRole = 'lansia'; // 'lansia' | 'petugas'

    const draw = () => {
      const isMasuk = activeMode === 'masuk';
      container.innerHTML = `
        <div class="login-shell">
          <section class="login-hero">
            <div>
              <div class="login-brand">
                <div class="brand-mark">SL</div>
                <div>
                  <div style="font-weight:800;font-size:1.2rem;letter-spacing:0.03em;">SILANSIA</div>
                  <div style="font-size:0.85rem;opacity:0.85;">Layanan Posbindu &amp; Pendamping Sehat Lansia</div>
                </div>
              </div>
              <div style="margin-top:38px;">
                <h1>Teman Sehat Lansia &amp; Catatan Posbindu</h1>
                <p class="hero-sub">
                  Membantu petugas Posbindu mencatat pemeriksaan dan memberi video edukasi,
                  sekaligus memudahkan lansia memantau kesehatan harian di rumah.
                </p>
              </div>
              <div class="hero-highlights">
                <div class="hero-item">
                  <span style="font-size:1.3rem;">🩺</span>
                  <div>
                    <strong>Halaman Petugas Posbindu</strong>
                    <span>Catat hasil periksa tensi, gula darah, asam urat, kolesterol, jadwal Posbindu, dan kirim video atau hasil edukasi ke lansia.</span>
                  </div>
                </div>
                <div class="hero-item">
                  <span style="font-size:1.3rem;">💚</span>
                  <div>
                    <strong>Halaman Lansia Mudah Dipakai</strong>
                    <span>Responden baru bisa langsung mendaftar di sini atau didaftarkan petugas. Sudah terdaftar? Tinggal masuk pakai Nama, Tanggal Lahir, dan Alamat.</span>
                  </div>
                </div>
              </div>
            </div>
            <div style="font-size:0.82rem;opacity:0.88;margin-top:24px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
              <span>Tersimpan: <strong>${activeLansiaCount} Lansia</strong> • <strong>${petugasCount} Petugas</strong> • Standar Posbindu &amp; SKILAS Kemenkes RI.</span>
              <button type="button" class="btn btn-sm" id="login-btn-sync" style="background:rgba(255,255,255,0.16);color:#fff;border:1px solid rgba(255,255,255,0.3);">
                🔄 ${NS.sync?.isCloudConfigured?.() ? 'Cloud Sync Aktif' : 'Atur Sync Cloud'}
              </button>
            </div>
          </section>

          <section class="login-panel">
            <div class="login-card">
              <div style="margin-bottom:16px;">
                <h2 style="margin:0 0 6px;font-size:1.5rem;">
                  ${isMasuk ? 'Masuk Akun SILANSIA' : 'Pendaftaran Akun Baru'}
                </h2>
                <p style="margin:0;color:var(--color-text-muted);font-size:0.95rem;">
                  ${isMasuk
                    ? 'Masuk dengan data akun asli Anda yang sudah terdaftar.'
                    : 'Daftarkan akun resmi Petugas atau Responden Lansia baru di bawah ini.'}
                </p>
              </div>

              <!-- Pilihan Utama: Masuk vs Daftar -->
              <div class="tab-bar" style="width:100%;margin-bottom:14px;background:#e2e8f0;">
                <button type="button" class="tab-btn ${isMasuk ? 'active' : ''}" data-mode="masuk" style="flex:1;">
                  🔑 Masuk (Sudah Daftar)
                </button>
                <button type="button" class="tab-btn ${!isMasuk ? 'active' : ''}" data-mode="daftar" style="flex:1;">
                  📝 Daftar Akun Baru
                </button>
              </div>

              <!-- Pilihan Peran: Lansia vs Petugas -->
              <div class="tab-bar" style="width:100%;margin-bottom:20px;">
                <button type="button" class="tab-btn ${activeRole === 'lansia' ? 'active' : ''}" data-role="lansia" style="flex:1;">
                  👵 ${isMasuk ? 'Masuk Lansia' : 'Daftar Lansia'}
                </button>
                <button type="button" class="tab-btn ${activeRole === 'petugas' ? 'active' : ''}" data-role="petugas" style="flex:1;">
                  🩺 ${isMasuk ? 'Masuk Petugas' : 'Daftar Petugas'}
                </button>
              </div>

              ${isMasuk && loginHistory.length > 0 ? `
                <div class="card stack-sm" style="margin-bottom:14px;padding:12px;">
                  <div style="font-size:0.86rem;font-weight:800;">Riwayat Akun pada Perangkat Ini</div>
                  <div class="row-wrap" style="gap:6px;">
                    ${loginHistory.map((h, idx) => `
                      <button type="button" class="btn btn-soft btn-sm" data-login-history="${idx}">
                        ${h.role === 'petugas' ? 'Petugas' : 'Lansia'} — ${NS.utils.escapeHtml(h.nama || h.username || '-')}
                      </button>
                    `).join('')}
                  </div>
                </div>
              ` : ''}

              ${isMasuk && activeRole === 'lansia' ? `
                <form id="form-login-lansia" class="stack-md">
                  ${activeLansiaCount === 0 ? `
                    <div class="alert-box kuning">
                      Belum ada akun lansia terdaftar di perangkat ini. Silakan klik <strong>Daftar Akun Baru</strong> terlebih dahulu atau minta petugas mendaftarkan Anda.
                    </div>
                  ` : `
                    <div class="alert-box info">
                      Masukkan <strong>Nama Lengkap, Tanggal Lahir, dan Alamat</strong> sesuai data pendaftaran Posbindu Anda.
                    </div>
                  `}
                  <div class="form-group">
                    <label class="form-label" for="lns-nama">Nama Lengkap</label>
                    <input class="form-input" id="lns-nama" type="text" placeholder="Ketik nama lengkap sesuai KTP" required autocomplete="name" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="lns-tgl-lahir">Tanggal Lahir</label>
                    <input class="form-input" id="lns-tgl-lahir" type="date" required autocomplete="bday" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="lns-alamat">Alamat Rumah</label>
                    <input class="form-input" id="lns-alamat" type="text" placeholder="Contoh: Jl. Merdeka No. 10, RT 01 RW 02" required />
                    <span class="form-hint">Ketik nama jalan, gang, atau dusun sesuai data pendaftaran Anda.</span>
                  </div>
                  <div id="login-error" class="alert-box merah hidden"></div>
                  <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">
                    Masuk ke Akun Lansia
                  </button>
                  <div class="row-between" style="padding-top:4px;">
                    <span class="form-hint">Responden baru / belum terdaftar?</span>
                    <button type="button" class="btn btn-soft btn-sm" id="switch-to-daftar">Daftar Akun Baru →</button>
                  </div>
                </form>
              ` : ''}

              ${isMasuk && activeRole === 'petugas' ? `
                <form id="form-login-petugas" class="stack-md">
                  ${petugasCount === 0 ? `
                    <div class="alert-box kuning">
                      Belum ada akun petugas terdaftar. Silakan buka <strong>Daftar Petugas Baru</strong> untuk membuat akun petugas resmi.
                    </div>
                  ` : ''}
                  <div class="form-group">
                    <label class="form-label" for="ptg-user">Username Petugas</label>
                    <input class="form-input" id="ptg-user" type="text" placeholder="Masukkan username petugas" required autocomplete="username" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="ptg-pass">Kata Sandi</label>
                    <input class="form-input" id="ptg-pass" type="password" placeholder="Masukkan kata sandi" required autocomplete="current-password" />
                  </div>
                  <div id="login-error" class="alert-box merah hidden"></div>
                  <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">
                    Masuk ke Halaman Petugas
                  </button>
                  <div class="row-between" style="padding-top:4px;">
                    <span class="form-hint">Belum punya akun petugas?</span>
                    <button type="button" class="btn btn-soft btn-sm" id="switch-to-daftar">Daftar Petugas Baru →</button>
                  </div>
                </form>
              ` : ''}

              ${!isMasuk && activeRole === 'lansia' ? `
                <form id="form-daftar-lansia" class="stack-md">
                  <div class="alert-box info">
                    Isi data diri responden lansia dengan benar. Setelah daftar, akun langsung aktif dan bisa digunakan untuk semua fitur.
                  </div>
                  <div class="form-grid">
                    <div class="form-group full">
                      <label class="form-label" for="reg-lns-nama">Nama Lengkap Sesuai KTP *</label>
                      <input class="form-input" id="reg-lns-nama" type="text" placeholder="Masukkan nama lengkap" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-lns-pob">Tempat Lahir</label>
                      <input class="form-input" id="reg-lns-pob" type="text" placeholder="Contoh: Tangerang" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-lns-dob">Tanggal Lahir *</label>
                      <input class="form-input" id="reg-lns-dob" type="date" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-lns-jk">Jenis Kelamin</label>
                      <select class="form-select" id="reg-lns-jk">
                        <option value="P">Perempuan</option>
                        <option value="L">Laki-laki</option>
                      </select>
                    </div>
                    <div class="form-group full">
                      <label class="form-label" for="reg-lns-alamat">Alamat Rumah Lengkap *</label>
                      <input class="form-input" id="reg-lns-alamat" type="text" placeholder="Jalan / Dusun, RT / RW, Kelurahan" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-lns-posbindu">Nama Posbindu / Wilayah</label>
                      <input class="form-input" id="reg-lns-posbindu" type="text" placeholder="Contoh: Posbindu Melati 1" value="Posbindu Melati 1" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-lns-hp">No. HP / WhatsApp Keluarga</label>
                      <input class="form-input" id="reg-lns-hp" type="tel" placeholder="Contoh: 0812xxxxxxxx" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-lns-riwayat">Riwayat Penyakit (jika ada)</label>
                      <input class="form-input" id="reg-lns-riwayat" type="text" placeholder="Misal: Darah Tinggi, Diabetes" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-lns-alergi">Alergi Obat / Makanan</label>
                      <input class="form-input" id="reg-lns-alergi" type="text" placeholder="Contoh: Tidak ada" />
                    </div>
                  </div>
                  <div id="login-error" class="alert-box merah hidden"></div>
                  <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">
                    Daftar &amp; Langsung Masuk
                  </button>
                  <div class="row-between" style="padding-top:4px;">
                    <span class="form-hint">Sudah pernah mendaftar?</span>
                    <button type="button" class="btn btn-soft btn-sm" id="switch-to-masuk">← Kembali ke Masuk</button>
                  </div>
                </form>
              ` : ''}

              ${!isMasuk && activeRole === 'petugas' ? `
                <form id="form-daftar-petugas" class="stack-md">
                  <div class="alert-box info">
                    Buat akun resmi Petugas / Peneliti Posbindu untuk mengelola data responden, pemeriksaan, dan materi edukasi.
                  </div>
                  <div class="form-grid">
                    <div class="form-group full">
                      <label class="form-label" for="reg-ptg-nama">Nama Lengkap Petugas *</label>
                      <input class="form-input" id="reg-ptg-nama" type="text" placeholder="Masukkan nama beserta gelar jika ada" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-ptg-jabatan">Jabatan / Peran *</label>
                      <input class="form-input" id="reg-ptg-jabatan" type="text" placeholder="Perawat / Kader Posbindu / Peneliti" value="Petugas Posbindu" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-ptg-puskesmas">Puskesmas / Posbindu *</label>
                      <input class="form-input" id="reg-ptg-puskesmas" type="text" placeholder="Nama Puskesmas atau Posbindu" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-ptg-hp">No. HP / WhatsApp Petugas</label>
                      <input class="form-input" id="reg-ptg-hp" type="tel" placeholder="Contoh: 0812xxxxxxxx" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-ptg-user">Buat Username *</label>
                      <input class="form-input" id="reg-ptg-user" type="text" placeholder="Minimal 3 huruf/angka tanpa spasi" required autocomplete="username" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-ptg-pass">Buat Kata Sandi *</label>
                      <input class="form-input" id="reg-ptg-pass" type="password" placeholder="Minimal 5 karakter" required autocomplete="new-password" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="reg-ptg-pass2">Ulangi Kata Sandi *</label>
                      <input class="form-input" id="reg-ptg-pass2" type="password" placeholder="Ketik ulang sandi" required autocomplete="new-password" />
                    </div>
                  </div>
                  <div id="login-error" class="alert-box merah hidden"></div>
                  <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">
                    Daftar Akun Petugas &amp; Masuk
                  </button>
                  <div class="row-between" style="padding-top:4px;">
                    <span class="form-hint">Sudah punya akun petugas?</span>
                    <button type="button" class="btn btn-soft btn-sm" id="switch-to-masuk">← Kembali ke Masuk</button>
                  </div>
                </form>
              ` : ''}
            </div>
          </section>
        </div>
      `;

      container.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.onclick = () => {
          activeMode = btn.getAttribute('data-mode');
          draw();
        };
      });

      container.querySelectorAll('[data-role]').forEach((btn) => {
        btn.onclick = () => {
          activeRole = btn.getAttribute('data-role');
          draw();
        };
      });

      container.querySelectorAll('[data-login-history]').forEach((btn) => {
        btn.onclick = () => {
          const h = loginHistory[Number(btn.getAttribute('data-login-history'))];
          if (!h) return;
          activeMode = 'masuk';
          activeRole = h.role === 'petugas' ? 'petugas' : 'lansia';
          draw();
          if (h.role === 'petugas') {
            const userInput = container.querySelector('#ptg-user');
            const passInput = container.querySelector('#ptg-pass');
            if (userInput) userInput.value = h.username || '';
            if (passInput) passInput.focus();
          } else {
            const nameInput = container.querySelector('#lns-nama');
            const dobInput = container.querySelector('#lns-tgl-lahir');
            const addressInput = container.querySelector('#lns-alamat');
            if (nameInput) nameInput.value = h.nama || '';
            if (dobInput) dobInput.value = h.tanggalLahir || '';
            if (addressInput) addressInput.value = h.alamat || '';
            if (nameInput) nameInput.focus();
          }
        };
      });

      const loginSyncBtn = container.querySelector('#login-btn-sync');
      if (loginSyncBtn && NS.app && typeof NS.app.openSyncModal === 'function') {
        loginSyncBtn.onclick = () => NS.app.openSyncModal(() => render(container, onAuthenticated));
      }

      const swDaftar = container.querySelector('#switch-to-daftar');
      if (swDaftar) {
        swDaftar.onclick = () => {
          activeMode = 'daftar';
          draw();
        };
      }
      const swMasuk = container.querySelector('#switch-to-masuk');
      if (swMasuk) {
        swMasuk.onclick = () => {
          activeMode = 'masuk';
          draw();
        };
      }

      const showErr = (msg) => {
        const box = container.querySelector('#login-error');
        if (box) {
          box.textContent = msg;
          box.classList.remove('hidden');
        }
      };

      if (isMasuk && activeRole === 'lansia') {
        const form = container.querySelector('#form-login-lansia');
        form.onsubmit = async (e) => {
          e.preventDefault();
          try {
            const session = await NS.auth.loginLansia({
              nama: container.querySelector('#lns-nama').value,
              tanggalLahir: container.querySelector('#lns-tgl-lahir').value,
              alamat: container.querySelector('#lns-alamat').value
            });
            NS.ui.toast(`Selamat datang, ${session.nama}!`, 'success');
            onAuthenticated(session);
          } catch (err) {
            showErr(err.message);
          }
        };
      } else if (isMasuk && activeRole === 'petugas') {
        const form = container.querySelector('#form-login-petugas');
        form.onsubmit = async (e) => {
          e.preventDefault();
          try {
            const session = await NS.auth.loginPetugas(
              container.querySelector('#ptg-user').value,
              container.querySelector('#ptg-pass').value
            );
            NS.ui.toast(`Berhasil masuk sebagai ${session.nama}`, 'success');
            onAuthenticated(session);
          } catch (err) {
            showErr(err.message);
          }
        };
      } else if (!isMasuk && activeRole === 'lansia') {
        const form = container.querySelector('#form-daftar-lansia');
        form.onsubmit = async (e) => {
          e.preventDefault();
          try {
            const session = await NS.auth.registerLansia({
              nama: container.querySelector('#reg-lns-nama').value,
              tempatLahir: container.querySelector('#reg-lns-pob')?.value || '',
              tanggalLahir: container.querySelector('#reg-lns-dob').value,
              jenisKelamin: container.querySelector('#reg-lns-jk').value,
              alamat: container.querySelector('#reg-lns-alamat').value,
              posbindu: container.querySelector('#reg-lns-posbindu').value,
              noHp: container.querySelector('#reg-lns-hp').value,
              riwayatPenyakit: container.querySelector('#reg-lns-riwayat').value,
              alergi: container.querySelector('#reg-lns-alergi').value
            });
            NS.ui.toast(`Pendaftaran berhasil! Selamat datang, ${session.nama}.`, 'success');
            onAuthenticated(session);
          } catch (err) {
            showErr(err.message);
          }
        };
      } else {
        const form = container.querySelector('#form-daftar-petugas');
        form.onsubmit = async (e) => {
          e.preventDefault();
          try {
            const session = await NS.auth.registerPetugas({
              nama: container.querySelector('#reg-ptg-nama').value,
              jabatan: container.querySelector('#reg-ptg-jabatan').value,
              puskesmas: container.querySelector('#reg-ptg-puskesmas').value,
              noHp: container.querySelector('#reg-ptg-hp').value,
              username: container.querySelector('#reg-ptg-user').value,
              password: container.querySelector('#reg-ptg-pass').value,
              confirmPassword: container.querySelector('#reg-ptg-pass2').value
            });
            NS.ui.toast(`Akun petugas berhasil dibuat! Selamat bertugas, ${session.nama}.`, 'success');
            onAuthenticated(session);
          } catch (err) {
            showErr(err.message);
          }
        };
      }
    };

    draw();
  }

  NS.views = NS.views || {};
  NS.views.login = { render };
})();
