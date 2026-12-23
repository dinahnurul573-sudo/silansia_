(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const STATUS_OPT = [
    { key: 'hadir', label: 'Hadir', badge: 'hijau' },
    { key: 'tidak_hadir', label: 'Tidak Hadir', badge: 'merah' },
    { key: 'izin', label: 'Izin / Sakit', badge: 'kuning' }
  ];

  async function render(container, ctx) {
    NS.auth.assertRole(ctx.session, 'petugas');

    let selectedDate = NS.utils.todayISO();
    let selectedJadwalId = '';

    const draw = async () => {
      const [lansiaList, jadwals, kehadiranList] = await Promise.all([
        NS.db.getAll('lansia_profiles'),
        NS.db.getAll('jadwal_posbindu'),
        NS.db.getAll('kehadiran_posyandu')
      ]);

      const activeLansia = lansiaList
        .filter((l) => l.statusAktif !== false)
        .sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
      const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));
      const sortedJadwals = [...jadwals].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

      const dateRecords = kehadiranList.filter((k) => k.tanggal === selectedDate);
      const recordByLansia = Object.fromEntries(dateRecords.map((k) => [k.lansiaId, k]));

      const hadirCnt = dateRecords.filter((k) => k.status === 'hadir').length;
      const tidakCnt = dateRecords.filter((k) => k.status === 'tidak_hadir').length;
      const izinCnt = dateRecords.filter((k) => k.status === 'izin').length;

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Kehadiran &amp; Jadwal Posyandu Lansia</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Catat daftar hadir peserta Posyandu/Posbindu dan kelola jadwal kegiatan. Data kehadiran otomatis masuk ke laporan Excel.
              </p>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-soft" id="keh-manage-jadwal">
                ${NS.icons.withLabel('calendar', `Kelola Jadwal (${jadwals.length})`, 18)}
              </button>
            </div>
          </div>

          <div class="card stack-md">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label" for="keh-tanggal">Tanggal Kegiatan Posyandu *</label>
                <input class="form-input" id="keh-tanggal" type="date" value="${NS.utils.escapeHtml(selectedDate)}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="keh-jadwal">Pilih Jadwal Kegiatan (Opsional)</label>
                <select class="form-select" id="keh-jadwal">
                  <option value="">-- Kegiatan Posyandu Tanggal Dipilih --</option>
                  ${sortedJadwals.map((j) => `
                    <option value="${j.id}" data-tgl="${j.tanggal}" ${selectedJadwalId === j.id ? 'selected' : ''}>
                      ${NS.utils.escapeHtml(j.judul)} (${NS.utils.formatDateID(j.tanggal)})
                    </option>
                  `).join('')}
                </select>
              </div>
            </div>

            <div class="row-between">
              <div class="row-wrap">
                <span class="badge badge-info">Terdaftar: ${activeLansia.length}</span>
                <span class="badge badge-hijau">Hadir: ${hadirCnt}</span>
                <span class="badge badge-merah">Tidak Hadir: ${tidakCnt}</span>
                <span class="badge badge-kuning">Izin: ${izinCnt}</span>
              </div>
              ${activeLansia.length > 0 ? `
                <button type="button" class="btn btn-primary btn-sm" id="keh-mark-all-hadir">Tandai Semua Hadir</button>
              ` : ''}
            </div>

            ${activeLansia.length === 0 ? `
              <div class="alert-box info">Belum ada data lansia terdaftar. Tambahkan data pada menu <strong>Data Lansia</strong>.</div>
            ` : `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Nama Lansia</th>
                      <th>Posbindu / Alamat</th>
                      <th>Status Kehadiran (${NS.utils.formatDateID(selectedDate)})</th>
                      <th>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${activeLansia.map((l) => {
                      const rec = recordByLansia[l.id];
                      const currentSt = rec?.status || '';
                      return `
                        <tr>
                          <td><strong>${NS.utils.escapeHtml(l.nama)}</strong></td>
                          <td>
                            <div>${NS.utils.escapeHtml(l.posbindu || '-')}</div>
                            <div style="font-size:0.78rem;color:var(--color-text-muted);">${NS.utils.escapeHtml(l.alamat || '-')}</div>
                          </td>
                          <td>
                            <div class="row-wrap" style="gap:6px;">
                              ${STATUS_OPT.map((opt) => `
                                <button
                                  type="button"
                                  class="btn btn-sm ${currentSt === opt.key ? (opt.key === 'hadir' ? 'btn-primary' : opt.key === 'tidak_hadir' ? 'btn-danger' : 'btn-accent') : 'btn-secondary'}"
                                  data-att-lns="${l.id}"
                                  data-att-st="${opt.key}"
                                >
                                  ${opt.label}
                                </button>
                              `).join('')}
                            </div>
                          </td>
                          <td>
                            <div class="row-wrap" style="gap:6px;">
                              <input
                                type="text"
                                class="form-input"
                                style="min-height:36px;padding:6px 10px;font-size:0.85rem;min-width:150px;"
                                data-att-note="${l.id}"
                                value="${NS.utils.escapeHtml(rec?.keterangan || '')}"
                                placeholder="Catatan (mis. datang pagi / sakit)"
                              />
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>

          <div class="card stack-md">
            <h2 class="card-title">Riwayat Kehadiran Tercatat (${kehadiranList.length})</h2>
            ${kehadiranList.length === 0 ? `
              <p style="margin:0;color:var(--color-text-muted);">Belum ada riwayat kehadiran tersimpan.</p>
            ` : `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal Kegiatan</th>
                      <th>Nama Lansia</th>
                      <th>Status</th>
                      <th>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${[...kehadiranList]
                      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))
                      .slice(0, 20)
                      .map((k) => {
                        const l = lansiaMap[k.lansiaId];
                        const meta = STATUS_OPT.find((o) => o.key === k.status) || { label: k.status, badge: 'neutral' };
                        return `
                          <tr>
                            <td>${NS.utils.formatDateID(k.tanggal)}</td>
                            <td><strong>${NS.utils.escapeHtml(l?.nama || k.lansiaNama || '-')}</strong></td>
                            <td><span class="badge badge-${meta.badge}">${NS.utils.escapeHtml(meta.label)}</span></td>
                            <td>${NS.utils.escapeHtml(k.keterangan || '-')}</td>
                          </tr>
                        `;
                      }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        </div>
      `;

      container.querySelector('#keh-manage-jadwal').onclick = () => ctx.navigate('jadwal');

      container.querySelector('#keh-tanggal').onchange = (e) => {
        selectedDate = e.target.value || NS.utils.todayISO();
        draw();
      };

      container.querySelector('#keh-jadwal').onchange = (e) => {
        selectedJadwalId = e.target.value;
        const opt = e.target.selectedOptions[0];
        const jTgl = opt ? opt.getAttribute('data-tgl') : '';
        if (jTgl) selectedDate = jTgl;
        draw();
      };

      const saveAttendance = async (lansiaId, status, keterangan) => {
        const l = lansiaMap[lansiaId];
        const recId = `att_${lansiaId}_${selectedDate}`;
        const existing = recordByLansia[lansiaId];
        await NS.db.put('kehadiran_posyandu', {
          id: existing ? existing.id : recId,
          lansiaId,
          lansiaNama: l?.nama || '',
          jadwalId: selectedJadwalId || '',
          tanggal: selectedDate,
          status,
          keterangan: keterangan !== undefined ? keterangan : (existing?.keterangan || ''),
          petugasNama: ctx.session.nama,
          updatedAt: new Date().toISOString()
        });
      };

      container.querySelectorAll('[data-att-lns]').forEach((btn) => {
        btn.onclick = async () => {
          const lid = btn.getAttribute('data-att-lns');
          const st = btn.getAttribute('data-att-st');
          const noteEl = container.querySelector(`[data-att-note="${lid}"]`);
          await saveAttendance(lid, st, noteEl ? noteEl.value.trim() : '');
          NS.ui.toast(`Kehadiran ${lansiaMap[lid]?.nama || ''} disimpan.`, 'success');
          draw();
        };
      });

      container.querySelectorAll('[data-att-note]').forEach((inp) => {
        inp.onchange = async () => {
          const lid = inp.getAttribute('data-att-note');
          const existing = recordByLansia[lid];
          await saveAttendance(lid, existing?.status || 'hadir', inp.value.trim());
          NS.ui.toast('Keterangan kehadiran diperbarui.', 'info');
        };
      });

      const markAllBtn = container.querySelector('#keh-mark-all-hadir');
      if (markAllBtn) {
        markAllBtn.onclick = async () => {
          for (const l of activeLansia) {
            await saveAttendance(l.id, 'hadir');
          }
          NS.ui.toast(`Semua (${activeLansia.length}) lansia ditandai Hadir pada ${NS.utils.formatDateID(selectedDate)}.`, 'success');
          draw();
        };
      }
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.petugasKehadiran = { render };
})();
