(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  function getReminderPrefKey(lansiaId) {
    return `silansia_eval_reminder_${lansiaId}`;
  }

  function getReminderPrefs(lansiaId) {
    try {
      const raw = localStorage.getItem(getReminderPrefKey(lansiaId));
      if (raw) return JSON.parse(raw);
    } catch (_e) {}
    return { enabled: true, waktu: 'Pagi (08:00)', snoozedDate: '' };
  }

  function saveReminderPrefs(lansiaId, prefs) {
    localStorage.setItem(getReminderPrefKey(lansiaId), JSON.stringify(prefs));
  }

  async function render(container, ctx) {
    NS.auth.assertRole(ctx.session, 'lansia');
    const lid = ctx.session.userId;

    const draw = async () => {
      const lansia = await NS.db.getById('lansia_profiles', lid);
      if (!lansia) {
        container.innerHTML = `<div class="alert-box merah">Data profil lansia tidak ditemukan.</div>`;
        return;
      }

      const usia = NS.utils.resolveAge(lansia);
      const ttlTxt = NS.utils.formatTTL(lansia.tempatLahir, lansia.tanggalLahir);
      const prefs = getReminderPrefs(lid);

      container.innerHTML = `
        <div class="stack-lg">
          <div>
            <h1 style="margin:0;font-size:var(--text-2xl);">Profil Saya</h1>
            <p style="margin:4px 0 0;color:var(--color-text-secondary);">
              Informasi identitas peserta Posyandu/Posbindu Lansia dan pengaturan pengingat evaluasi harian.
            </p>
          </div>

          <div class="grid-2" style="align-items:start;">
            <div class="card stack-md">
              <div class="row-between">
                <h2 class="card-title">Identitas Diri Lansia</h2>
                <span class="badge badge-info">ID: ${NS.utils.escapeHtml(lansia.id)}</span>
              </div>

              <div class="stack-sm" style="background:var(--color-surface-muted);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--color-border);">
                <div><strong>Nama Lengkap:</strong> ${NS.utils.escapeHtml(lansia.nama)}</div>
                <div><strong>Tempat &amp; Tanggal Lahir:</strong> ${NS.utils.escapeHtml(ttlTxt)}</div>
                <div><strong>Umur:</strong> ${usia === '-' ? '-' : `${usia} Tahun`}</div>
                <div><strong>Jenis Kelamin:</strong> ${NS.utils.formatGender(lansia.jenisKelamin)}</div>
                <div><strong>Wilayah Posbindu / Posyandu:</strong> ${NS.utils.escapeHtml(lansia.posbindu || '-')}</div>
              </div>

              <form id="form-lns-profil" class="stack-md">
                <div class="form-group">
                  <label class="form-label" for="prof-alamat">Alamat / RT-RW</label>
                  <input class="form-input" id="prof-alamat" name="alamat" value="${NS.utils.escapeHtml(lansia.alamat || '')}" required />
                </div>
                <div class="form-group">
                  <label class="form-label" for="prof-hp">Nomor Kontak / HP Keluarga</label>
                  <input class="form-input" id="prof-hp" name="noHp" type="tel" value="${NS.utils.escapeHtml(lansia.noHp || '')}" placeholder="Contoh: 0812xxxxxxxx" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="prof-riwayat">Riwayat Penyakit (pisahkan dengan koma)</label>
                  <input class="form-input" id="prof-riwayat" name="riwayatPenyakit" value="${NS.utils.escapeHtml((lansia.riwayatPenyakit || []).join(', '))}" placeholder="Contoh: Hipertensi, Diabetes" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="prof-alergi">Alergi Obat / Makanan</label>
                  <input class="form-input" id="prof-alergi" name="alergi" value="${NS.utils.escapeHtml(lansia.alergi || 'Tidak ada')}" />
                </div>
                <button type="submit" class="btn btn-primary btn-lg">
                  ${NS.icons.withLabel('check', 'Simpan Perubahan Profil', 20)}
                </button>
              </form>
            </div>

            <div class="stack-md">
              <div class="card stack-md">
                <h2 class="card-title">Pengaturan Pengingat Evaluasi Harian</h2>
                <p style="margin:0;color:var(--color-text-secondary);font-size:var(--text-sm);">
                  Atur pengingat sederhana agar tidak lupa mencatat kondisi kesehatan dan keluhan setiap hari.
                </p>
                <form id="form-reminder-prefs" class="stack-md">
                  <label class="checklist-item ${prefs.enabled ? 'checked' : ''}">
                    <div>
                      <div style="font-weight:700;">Tampilkan Pengingat di Beranda</div>
                      <div style="font-size:var(--text-xs);color:var(--color-text-secondary);">Menampilkan sapaan lembut jika hari ini belum mengisi evaluasi kesehatan.</div>
                    </div>
                    <input type="checkbox" id="rem-enabled" ${prefs.enabled ? 'checked' : ''} style="width:26px;height:26px;accent-color:var(--color-primary);" />
                  </label>

                  <div class="form-group">
                    <label class="form-label" for="rem-waktu">Waktu Pengingat Pilihan</label>
                    <select class="form-select" id="rem-waktu">
                      ${['Pagi (08:00)', 'Siang (12:00)', 'Sore (16:00)', 'Malam (19:00)'].map((w) => `
                        <option value="${w}" ${prefs.waktu === w ? 'selected' : ''}>${w}</option>
                      `).join('')}
                    </select>
                  </div>

                  <button type="submit" class="btn btn-soft btn-lg">
                    ${NS.icons.withLabel('bell', 'Simpan Pengaturan Pengingat', 20)}
                  </button>
                </form>
                <div style="font-size:var(--text-xs);color:var(--color-text-muted);">
                  Catatan: Pengingat ditampilkan secara langsung di dalam aplikasi SILANSIA (tidak memerlukan server notifikasi eksternal).
                </div>
              </div>

              <div class="card stack-sm">
                <h2 class="card-title">Aktivitas Pendukung Lainnya</h2>
                <div class="row-wrap">
                  <button type="button" class="btn btn-secondary" id="prof-go-safety">
                    ${NS.icons.withLabel('shield', 'Keamanan Rumah', 20)}
                  </button>
                  <button type="button" class="btn btn-secondary" id="prof-go-games">
                    ${NS.icons.withLabel('brain', 'Asah Otak', 20)}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#form-lns-profil').onsubmit = async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        await NS.auth.updateLansiaSelfProfile(lid, {
          alamat: fd.get('alamat'),
          noHp: fd.get('noHp'),
          riwayatPenyakit: fd.get('riwayatPenyakit'),
          alergi: fd.get('alergi')
        });
        NS.ui.toast('Profil Anda berhasil diperbarui.', 'success');
        draw();
      };

      container.querySelector('#form-reminder-prefs').onsubmit = (ev) => {
        ev.preventDefault();
        const enabled = container.querySelector('#rem-enabled').checked;
        const waktu = container.querySelector('#rem-waktu').value;
        saveReminderPrefs(lid, { enabled, waktu, snoozedDate: '' });
        NS.ui.toast(enabled ? `Pengingat diaktifkan (${waktu}).` : 'Pengingat dinonaktifkan.', 'success');
        draw();
      };

      container.querySelector('#prof-go-safety').onclick = () => ctx.navigate('keamanan');
      container.querySelector('#prof-go-games').onclick = () => ctx.navigate('games');
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.lansiaProfil = { render, getReminderPrefs, saveReminderPrefs };
})();
