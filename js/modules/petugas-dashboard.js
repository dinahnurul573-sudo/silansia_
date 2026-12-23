(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function render(container, ctx) {
    NS.auth.assertRole(ctx.session, 'petugas');
    const [lansiaList, exams, jadwals, tindakLanjut, eduMedia, kehadiranList, evaluations, consults] = await Promise.all([
      NS.db.getAll('lansia_profiles'),
      NS.db.getAll('pemeriksaan'),
      NS.db.getAll('jadwal_posbindu'),
      NS.db.getAll('tindak_lanjut'),
      NS.db.getAll('edukasi_media'),
      NS.db.getAll('kehadiran_posyandu'),
      NS.db.getAll('daily_evaluations'),
      NS.db.getAll('consultations')
    ]);
    const eduVideos = eduMedia.filter((m) => m.tipe === 'video');
    const petugasEduList = eduVideos.filter((v) => v.sumber !== 'builtin' && !v.isBuiltin);
    const newConsultCount = consults.filter((c) => c.status === 'terkirim').length;
    const worsenEvalCount = evaluations.filter((e) => e.perubahan === 'memburuk' || e.tingkatKeluhan === 'berat').length;

    const activeLansia = lansiaList.filter((l) => l.statusAktif !== false);
    const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));

    const sortedExams = [...exams]
      .map((ex) => NS.clinical.normalizeExam(ex, lansiaMap[ex.lansiaId]?.jenisKelamin))
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
    const latestExamByLansia = {};
    sortedExams.forEach((ex) => {
      if (!latestExamByLansia[ex.lansiaId]) {
        latestExamByLansia[ex.lansiaId] = ex;
      }
    });

    const latestValues = Object.values(latestExamByLansia);
    const countMerah = latestValues.filter((e) => e.statusRisiko === 'merah').length;
    const countKuning = latestValues.filter((e) => e.statusRisiko === 'kuning').length;
    const countHijau = latestValues.filter((e) => e.statusRisiko === 'hijau').length;
    const pendingTL = tindakLanjut.filter((t) => t.status !== 'selesai');
    const upcomingJadwal = jadwals
      .filter((j) => j.status !== 'selesai')
      .sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || ''));

    // Pusat Peringatan Dini (Warning Kemenkes)
    const todayStr = NS.utils.todayISO();
    const warnings = [];
    latestValues.forEach((ex) => {
      const l = lansiaMap[ex.lansiaId];
      if (!l) return;
      if (ex.statusRisiko === 'merah') {
        warnings.push({
          level: 'merah',
          lansiaId: l.id,
          nama: l.nama,
          pesan: ex.klasifikasi?.ringkasanKlinis || 'Temuan klinis risiko tinggi.'
        });
      } else if ((ex.klasifikasi?.kemenkes?.positifCount || 0) > 0) {
        warnings.push({
          level: 'kuning',
          lansiaId: l.id,
          nama: l.nama,
          pesan: `SKILAS Kemenkes: ${ex.klasifikasi.kemenkes.positifDomains.join(', ')}`
        });
      }
    });
    pendingTL.forEach((tl) => {
      if (tl.targetTanggal && tl.targetTanggal <= todayStr) {
        const l = lansiaMap[tl.lansiaId];
        warnings.push({
          level: 'merah',
          lansiaId: tl.lansiaId,
          nama: l?.nama || 'Lansia',
          pesan: `Agenda tindak lanjut jatuh tempo (${NS.utils.formatDateID(tl.targetTanggal)}): ${tl.judul}`
        });
      }
    });

    const metricStats = [
      {
        label: 'Tekanan Darah Tinggi',
        count: latestValues.filter((e) => e.klasifikasi?.statusPerParam?.tekananDarah?.status === 'merah').length,
        color: '#dc2626'
      },
      {
        label: 'Gula Darah Tinggi',
        count: latestValues.filter((e) => e.klasifikasi?.statusPerParam?.gulaDarah?.status === 'merah').length,
        color: '#d97706'
      },
      {
        label: 'Kolesterol Tinggi',
        count: latestValues.filter((e) => e.klasifikasi?.statusPerParam?.kolesterol?.status === 'merah').length,
        color: '#7c3aed'
      },
      {
        label: 'Asam Urat Di Atas Normal',
        count: latestValues.filter((e) => e.klasifikasi?.statusPerParam?.asamUrat?.status !== 'hijau').length,
        color: '#0284c7'
      }
    ];
    const totalLatest = Math.max(1, latestValues.length);

    container.innerHTML = `
      <div class="stack-lg">
        <div class="row-between">
          <div>
            <h1 style="margin:0;font-size:1.55rem;">Dashboard Data Lansia &amp; Posbindu</h1>
            <p style="margin:4px 0 0;color:var(--color-text-muted);">
              Ringkasan kondisi kesehatan lansia binaan, kasus prioritas, dan jadwal Posbindu.
            </p>
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-primary" id="dash-go-exam">+ Pencatatan Pemeriksaan</button>
            <button type="button" class="btn btn-accent" id="dash-dl-excel-main">
              ${NS.icons.withLabel('excel', 'UNDUH LAPORAN EXCEL (.xlsx)', 18)}
            </button>
            <button type="button" class="btn btn-secondary" id="dash-go-report">Filter Laporan &amp; PDF</button>
            <button type="button" class="btn btn-soft" id="dash-add-edu">+ Tambah Edukasi</button>
          </div>
        </div>

        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">Total Lansia Aktif</div>
            <div class="kpi-value">${activeLansia.length}</div>
            <div class="kpi-sub">Terdaftar di Posbindu</div>
          </div>
          <div class="kpi-card info">
            <div class="kpi-label">Total Pemeriksaan</div>
            <div class="kpi-value">${exams.length}</div>
            <div class="kpi-sub">Hijau: ${countHijau} | Waspada: ${countKuning} | Risiko: ${countMerah}</div>
          </div>
          <div class="kpi-card danger">
            <div class="kpi-label">Konsultasi Baru Masuk</div>
            <div class="kpi-value">${newConsultCount}</div>
            <div class="kpi-sub"><button type="button" class="btn btn-soft btn-sm" id="dash-go-konsul" style="margin-top:4px;">Buka Konsultasi</button></div>
          </div>
          <div class="kpi-card warn">
            <div class="kpi-label">Evaluasi Memburuk / Berat</div>
            <div class="kpi-value">${worsenEvalCount}</div>
            <div class="kpi-sub"><button type="button" class="btn btn-soft btn-sm" id="dash-go-eval" style="margin-top:4px;">Cek Evaluasi Harian</button></div>
          </div>
        </div>

        ${warnings.length > 0 ? `
          <div class="card" style="border-left:6px solid var(--color-merah);">
            <div class="card-header" style="margin-bottom:10px;">
              <h3 class="card-title" style="color:var(--color-merah);">⚠️ Peringatan Dini &amp; Warning Standar Kemenkes (${warnings.length})</h3>
              <button type="button" class="btn btn-soft btn-sm" id="dash-go-tl">Buka Tindak Lanjut</button>
            </div>
            <div class="stack-sm">
              ${warnings.slice(0, 5).map((w) => `
                <div class="alert-box ${w.level} row-between" style="padding:10px 14px;">
                  <div>
                    <strong>${NS.utils.escapeHtml(w.nama)}</strong> — ${NS.utils.escapeHtml(w.pesan)}
                  </div>
                  <span class="badge badge-${w.level}">${w.level === 'merah' ? 'SEGERA' : 'PANTAU'}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Distribusi Temuan Risiko Tinggi (Skrining Terakhir)</h3>
              <span class="badge badge-info">${latestValues.length} Lansia Terskrining</span>
            </div>
            <div class="stack-md">
              ${metricStats.map((m) => {
                const pct = Math.round((m.count / totalLatest) * 100);
                return `
                  <div class="bar-row">
                    <span style="font-weight:600;color:var(--color-text-secondary);">${m.label}</span>
                    <div class="bar-track">
                      <div class="bar-fill" style="width:${pct}%;background:${m.color};"></div>
                    </div>
                    <span style="text-align:right;font-weight:700;">${m.count} (${pct}%)</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Jadwal Posbindu Mendatang</h3>
              <button type="button" class="btn btn-soft btn-sm" id="dash-go-jadwal">Kelola Jadwal</button>
            </div>
            ${upcomingJadwal.length === 0 ? `<p style="color:var(--color-text-muted);">Belum ada jadwal mendatang.</p>` : `
              <div class="stack-sm">
                ${upcomingJadwal.slice(0, 3).map((j) => `
                  <div style="padding:12px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                    <div class="row-between">
                      <strong>${NS.utils.escapeHtml(j.judul)}</strong>
                      <span class="badge badge-info">${NS.utils.formatDateID(j.tanggal)}</span>
                    </div>
                    <div style="font-size:0.85rem;color:var(--color-text-secondary);margin-top:4px;">
                      ⏰ ${NS.utils.escapeHtml(j.waktuMulai)}–${NS.utils.escapeHtml(j.waktuSelesai)} | 📍 ${NS.utils.escapeHtml(j.lokasi)}
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🎬 Video Edukasi &amp; Hasil Penyuluhan untuk Lansia</h3>
              <p style="margin:2px 0 0;font-size:0.84rem;color:var(--color-text-muted);">
                Masukkan video dan hasil edukasi di sini agar langsung bisa dilihat dan didengarkan di akun lansia.
              </p>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-primary btn-sm" id="dash-card-add-edu">+ Tambah Edukasi</button>
              <button type="button" class="btn btn-soft btn-sm" id="dash-go-edu">Kelola Semua (${eduVideos.length})</button>
            </div>
          </div>

          ${petugasEduList.length === 0 ? `
            <div class="alert-box info row-between">
              <span>Saat ini tersedia <strong>${eduVideos.length} video edukasi bawaan</strong> untuk lansia. Klik <strong>+ Tambah Edukasi</strong> bila petugas ingin menambahkan video atau hasil penyuluhan khusus.</span>
            </div>
          ` : `
            <div class="stack-sm">
              ${petugasEduList.slice(0, 4).map((v) => {
                const targetName = !v.targetLansiaId || v.targetLansiaId === 'all'
                  ? 'Semua Lansia'
                  : (lansiaMap[v.targetLansiaId]?.nama || 'Lansia Terpilih');
                return `
                  <div class="row-between" style="padding:12px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                    <div style="flex:1;">
                      <div class="row-wrap">
                        <strong>${NS.utils.escapeHtml(v.judul)}</strong>
                        <span class="badge badge-hijau">Untuk: ${NS.utils.escapeHtml(targetName)}</span>
                        <span class="badge badge-info">${NS.utils.escapeHtml(v.kategori)}</span>
                      </div>
                      <div style="font-size:0.84rem;color:var(--color-text-secondary);margin-top:4px;">
                        ${NS.utils.escapeHtml(v.hasilEdukasi || v.deskripsi || '')}
                      </div>
                    </div>
                    <div class="row-wrap" style="gap:6px;">
                      <button type="button" class="btn btn-secondary btn-sm" data-dash-edit-edu="${v.id}">Edit</button>
                      <button type="button" class="btn btn-danger btn-sm" data-dash-del-edu="${v.id}">Hapus</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Pemeriksaan Terbaru &amp; Status Risiko</h3>
            <button type="button" class="btn btn-soft btn-sm" id="dash-go-lansia">Lihat Semua Data Lansia</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Nama Lansia</th>
                  <th>Posbindu</th>
                  <th>Tekanan Darah</th>
                  <th>Gula Darah</th>
                  <th>Asam Urat</th>
                  <th>Kolesterol</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${sortedExams.slice(0, 8).map((ex) => {
                  const l = lansiaMap[ex.lansiaId] || {};
                  const gulaTxt = NS.utils.toExamNum(ex.lab?.gulaDarah) !== null
                    ? `${ex.lab.gulaDarah} (${ex.lab?.jenisGula || 'GDS'})`
                    : '-';
                  return `
                    <tr>
                      <td>${NS.utils.formatDateID(ex.tanggal)}</td>
                      <td><strong>${NS.utils.escapeHtml(l.nama || '-')}</strong><br><small style="color:var(--color-text-muted);">${l.usia || NS.utils.calcAge(l.tanggalLahir)} th</small></td>
                      <td>${NS.utils.escapeHtml(l.posbindu || '-')}</td>
                      <td>${NS.utils.formatBP(ex.ttv?.sistolik, ex.ttv?.diastolik)}</td>
                      <td>${gulaTxt}</td>
                      <td>${NS.utils.formatExamVal(ex.lab?.asamUrat, 'mg/dL')}</td>
                      <td>${NS.utils.formatExamVal(ex.lab?.kolesterol, 'mg/dL')}</td>
                      <td>${NS.ui.statusBadge(ex.statusRisiko)}</td>
                      <td>
                        <button type="button" class="btn btn-secondary btn-sm" data-pdf-id="${ex.lansiaId}">PDF</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#dash-go-exam').onclick = () => ctx.navigate('pemeriksaan');
    container.querySelector('#dash-dl-excel-main').onclick = () => {
      NS.exportExcel.downloadLaporanPosyanduExcel({
        lansiaList,
        exams: sortedExams,
        kehadiranList,
        evaluations,
        lansiaMap
      });
      NS.ui.toast('Laporan Excel (.xlsx) 5 sheet berhasil diunduh.', 'success');
    };
    container.querySelector('#dash-go-report').onclick = () => ctx.navigate('laporan');
    container.querySelector('#dash-go-konsul').onclick = () => ctx.navigate('konsultasi');
    container.querySelector('#dash-go-eval').onclick = () => ctx.navigate('evaluasi');
    container.querySelector('#dash-go-jadwal').onclick = () => ctx.navigate('kehadiran');
    container.querySelector('#dash-go-lansia').onclick = () => ctx.navigate('lansia');
    container.querySelector('#dash-go-edu').onclick = () => ctx.navigate('edukasi');
    const openEduModal = (existing = null) => {
      if (NS.views.petugasEdukasi && typeof NS.views.petugasEdukasi.openEditorModal === 'function') {
        NS.views.petugasEdukasi.openEditorModal({
          existing,
          session: ctx.session,
          onSaved: () => render(container, ctx)
        });
      }
    };
    container.querySelector('#dash-add-edu').onclick = () => openEduModal(null);
    container.querySelector('#dash-card-add-edu').onclick = () => openEduModal(null);
    container.querySelectorAll('[data-dash-edit-edu]').forEach((b) => {
      b.onclick = () => {
        const item = petugasEduList.find((x) => x.id === b.getAttribute('data-dash-edit-edu'));
        if (item) openEduModal(item);
      };
    });
    container.querySelectorAll('[data-dash-del-edu]').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-dash-del-edu');
        NS.ui.confirmDialog('Hapus Edukasi', 'Yakin ingin menghapus video dan hasil edukasi ini?', async () => {
          await NS.db.remove('edukasi_media', id);
          if (NS.seed && typeof NS.seed.markBuiltinDeleted === 'function') {
            NS.seed.markBuiltinDeleted(id);
          }
          NS.ui.toast('Materi edukasi dihapus.', 'info');
          render(container, ctx);
        });
      };
    });
    const goTlBtn = container.querySelector('#dash-go-tl');
    if (goTlBtn) goTlBtn.onclick = () => ctx.navigate('tindaklanjut');

    container.querySelectorAll('[data-pdf-id]').forEach((btn) => {
      btn.onclick = async () => {
        const lid = btn.getAttribute('data-pdf-id');
        const l = lansiaMap[lid];
        if (!l) return;
        const lExams = exams.filter((e) => e.lansiaId === lid);
        const lTl = tindakLanjut.filter((t) => t.lansiaId === lid);
        NS.exportPdf.downloadIndividuPdf(l, lExams, lTl);
        NS.ui.toast(`Kartu PDF ${l.nama} berhasil diunduh.`, 'success');
      };
    });
  }

  NS.views = NS.views || {};
  NS.views.petugasDashboard = { render };
})();
