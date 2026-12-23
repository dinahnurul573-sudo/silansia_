(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function render(container, ctx) {
    if (ctx && ctx.session) NS.auth.assertRole(ctx.session, 'petugas');
    let filterFrom = '';
    let filterTo = '';
    let filterLansiaId = 'ALL';
    let filterPos = 'ALL';
    let filterRisk = 'ALL';

    const draw = async () => {
      const [lansiaList, exams, tindakLanjut, edukasiList, foodLogs, safetyLogs, kehadiranList, evaluations] = await Promise.all([
        NS.db.getAll('lansia_profiles'),
        NS.db.getAll('pemeriksaan'),
        NS.db.getAll('tindak_lanjut'),
        NS.db.getAll('edukasi_media'),
        NS.db.getAll('food_logs'),
        NS.db.getAll('home_safety'),
        NS.db.getAll('kehadiran_posyandu'),
        NS.db.getAll('daily_evaluations')
      ]);

      const getExtraInfo = (lid) => {
        const l = lansiaMap[lid] || {};
        const lFood = foodLogs.filter((f) => f.lansiaId === lid).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))[0];
        const lSafety = safetyLogs.filter((s) => s.lansiaId === lid).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))[0];
        const dietEval = lFood ? NS.clinical.evaluateDailyDiet(lFood.items || [], l.riwayatPenyakit || []) : null;
        const safetyEval = lSafety ? NS.clinical.evaluateHomeSafety(lSafety.checklist || {}) : null;
        return {
          dietSummary: dietEval ? `${dietEval.label} (${dietEval.skor}/100)` : 'Belum diisi',
          safetySummary: safetyEval ? `${safetyEval.skor}% - ${safetyEval.label}` : 'Belum diisi'
        };
      };

      const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));
      const posList = Array.from(new Set(lansiaList.map((l) => l.posbindu).filter(Boolean)));

      const dataset = NS.clinical.buildRekapDataset({
        lansiaList,
        exams,
        filterFrom,
        filterTo,
        filterLansiaId,
        filterPos,
        filterRisk
      });
      const activeLansia = lansiaList
        .filter((l) => l.statusAktif !== false)
        .sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
      const normalizedExams = dataset.normalizedExams;
      const rows = dataset.rows;
      const stats = dataset.stats;

      const filterDesc = `${filterFrom || 'Awal'} s/d ${filterTo || 'Sekarang'} | ${filterPos === 'ALL' ? 'Semua Posbindu' : filterPos}`;

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Ekspor Laporan Skrining (PDF &amp; Excel) &amp; Pengaturan</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Unduh laporan rekap seluruh lansia atau kartu skrining individu otomatis tanpa koneksi internet.
              </p>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-primary" id="btn-dl-rekap-pdf">⬇ Download Rekap PDF</button>
              <button type="button" class="btn btn-accent" id="btn-dl-rekap-xlsx">⬇ UNDUH LAPORAN EXCEL (.xlsx)</button>
            </div>
          </div>

          <div class="alert-box info">
            <strong>Isi File Excel (.xlsx) 5 Sheet:</strong>
            Sheet 1: <em>Data Lansia</em> • Sheet 2: <em>Hasil Pemeriksaan</em> • Sheet 3: <em>Riwayat Kehadiran</em> • Sheet 4: <em>Rekapitulasi</em> • Sheet 5: <em>Evaluasi Harian</em>.
            Data diambil langsung dari database aplikasi sesuai filter nama lansia &amp; periode tanggal di bawah.
          </div>

          <div class="card stack-md">
            <h3 class="card-title">Filter Laporan (Nama Lansia, Periode Tanggal, Posbindu, Status)</h3>
            <div class="form-grid" style="grid-template-columns:repeat(5,minmax(0,1fr));">
              <div class="form-group">
                <label class="form-label">Nama Lansia</label>
                <select class="form-select" id="rep-lansia">
                  <option value="ALL">Seluruh Data Lansia</option>
                  ${activeLansia.map((l) => `<option value="${l.id}" ${filterLansiaId === l.id ? 'selected' : ''}>${NS.utils.escapeHtml(l.nama)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Dari Tanggal</label>
                <input class="form-input" type="date" id="rep-from" value="${filterFrom}" />
              </div>
              <div class="form-group">
                <label class="form-label">Sampai Tanggal</label>
                <input class="form-input" type="date" id="rep-to" value="${filterTo}" />
              </div>
              <div class="form-group">
                <label class="form-label">Posbindu</label>
                <select class="form-select" id="rep-pos">
                  <option value="ALL">Semua Posbindu</option>
                  ${posList.map((p) => `<option value="${NS.utils.escapeHtml(p)}" ${filterPos === p ? 'selected' : ''}>${NS.utils.escapeHtml(p)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Status Risiko</label>
                <select class="form-select" id="rep-risk">
                  <option value="ALL" ${filterRisk === 'ALL' ? 'selected' : ''}>Semua Status</option>
                  <option value="hijau" ${filterRisk === 'hijau' ? 'selected' : ''}>Normal (Hijau)</option>
                  <option value="kuning" ${filterRisk === 'kuning' ? 'selected' : ''}>Waspada (Kuning)</option>
                  <option value="merah" ${filterRisk === 'merah' ? 'selected' : ''}>Risiko Tinggi (Merah)</option>
                </select>
              </div>
            </div>

            <div class="row-wrap">
              <span class="badge badge-info">Lansia Terdaftar: ${stats.totalLansia}</span>
              <span class="badge badge-neutral">Belum Diperiksa: ${stats.belumDiperiksa}</span>
              <span class="badge badge-info">Total Pemeriksaan: ${stats.totalPemeriksaan}</span>
              <span class="badge badge-hijau">Normal: ${stats.hijau}</span>
              <span class="badge badge-kuning">Waspada: ${stats.kuning}</span>
              <span class="badge badge-merah">Risiko Tinggi: ${stats.merah}</span>
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Tanggal Periksa</th>
                    <th>Identitas Lansia (Nama, TTL, Umur/JK, Alamat)</th>
                    <th>Petugas</th>
                    <th>TD (mmHg)</th>
                    <th>TTV Lain</th>
                    <th>BB / TB / IMT / LP</th>
                    <th>Lab (Gula / AU / Kol)</th>
                    <th>SKILAS, Keluhan &amp; Catatan</th>
                    <th>Status</th>
                    <th>Unduh Individu</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.length === 0 ? `
                    <tr><td colspan="10" style="text-align:center;padding:24px;color:var(--color-text-muted);">Tidak ada data pada filter yang dipilih.</td></tr>
                  ` : rows.map((r) => `
                    <tr>
                      <td>${r.tanggal !== '-' ? NS.utils.formatDateID(r.tanggal) : '-'}</td>
                      <td>
                        <strong>${NS.utils.escapeHtml(r.lansiaNama)}</strong>
                        <div style="font-size:0.78rem;color:var(--color-text-secondary);">
                          TTL: ${NS.utils.escapeHtml(r.ttl)} • Umur: ${r.usia === '-' ? '-' : `${r.usia} th`} • ${NS.utils.escapeHtml(r.jenisKelaminLabel)}
                        </div>
                        <div style="font-size:0.76rem;color:var(--color-text-muted);">
                          ${NS.utils.escapeHtml(r.alamat)} (${NS.utils.escapeHtml(r.posbindu)})
                        </div>
                      </td>
                      <td>${NS.utils.escapeHtml(r.petugasNama)}</td>
                      <td>${NS.utils.formatBP(r.sistolik, r.diastolik, { withUnit: false })}</td>
                      <td style="font-size:0.78rem;">
                        Nadi: ${r.nadi} • Suhu: ${r.suhu}<br>
                        RR: ${r.rr} • SpO2: ${r.spo2}
                      </td>
                      <td style="font-size:0.78rem;">
                        BB: ${r.bb} • TB: ${r.tb}<br>
                        IMT: ${r.imt} • LP: ${r.lingkarPerut}
                      </td>
                      <td style="font-size:0.78rem;">
                        Gula: ${r.gulaDarah !== '-' ? `${r.gulaDarah} (${r.jenisGula})` : '-'}<br>
                        AU: ${r.asamUrat} • Kol: ${r.kolesterol}
                      </td>
                      <td style="font-size:0.78rem;max-width:220px;">
                        <div><strong>SKILAS:</strong> ${NS.utils.escapeHtml(r.skilasLabel)}</div>
                        <div><strong>Keluhan:</strong> ${NS.utils.escapeHtml(r.keluhan)}</div>
                        <div><strong>Cat:</strong> ${NS.utils.escapeHtml(r.catatanPetugas)}</div>
                      </td>
                      <td>${r.hasExam ? NS.ui.statusBadge(r.statusRisiko) : '<span class="badge badge-neutral">Belum Diperiksa</span>'}</td>
                      <td>
                        <div class="row-wrap" style="gap:6px;">
                          <button type="button" class="btn btn-secondary btn-sm" data-ind-pdf="${r.lansiaId}">PDF</button>
                          <button type="button" class="btn btn-secondary btn-sm" data-ind-xlsx="${r.lansiaId}">Excel</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="grid-2">
            <div class="card stack-md">
              <div class="row-between">
                <h3 class="card-title">Kelola Konten Edukasi Lansia</h3>
                <button type="button" class="btn btn-soft btn-sm" id="btn-add-edu">+ Tambah Video / Musik</button>
              </div>
              <div class="stack-sm">
                ${edukasiList.map((e) => `
                  <div class="row-between" style="padding:10px;border:1px solid var(--color-border);border-radius:var(--radius-sm);">
                    <div>
                      <span class="badge ${e.tipe === 'video' ? 'badge-info' : 'badge-hijau'}">${e.tipe.toUpperCase()}</span>
                      <strong style="margin-left:6px;">${NS.utils.escapeHtml(e.judul)}</strong>
                      <div style="font-size:0.8rem;color:var(--color-text-muted);">${NS.utils.escapeHtml(e.kategori)} • ${NS.utils.escapeHtml(e.sumber)}</div>
                    </div>
                    <button type="button" class="btn btn-danger btn-sm" data-del-edu="${e.id}">Hapus</button>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="card stack-md">
              <h3 class="card-title">Sinkronisasi Cloud Antarpetugas &amp; Cadangan Database</h3>
              <p style="margin:0;font-size:0.9rem;color:var(--color-text-secondary);">
                Hubungkan database terpusat Firebase agar seluruh akun petugas saling tersinkronisasi otomatis, atau ekspor/pulihkan cadangan JSON.
              </p>
              <div class="row-wrap">
                <button type="button" class="btn btn-primary" id="btn-open-sync-cfg">🔄 Atur / Cek Sinkronisasi Cloud</button>
                <button type="button" class="btn btn-secondary" id="btn-backup-json">Ekspor Cadangan (.json)</button>
                <label class="btn btn-secondary" style="cursor:pointer;">
                  Impor Cadangan (.json)
                  <input type="file" id="inp-restore-json" accept="application/json" style="display:none;" />
                </label>
                <button type="button" class="btn btn-danger" id="btn-reset-data">Kosongkan Data Responden</button>
              </div>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#rep-lansia').onchange = (e) => { filterLansiaId = e.target.value; draw(); };
      container.querySelector('#rep-from').onchange = (e) => { filterFrom = e.target.value; draw(); };
      container.querySelector('#rep-to').onchange = (e) => { filterTo = e.target.value; draw(); };
      container.querySelector('#rep-pos').onchange = (e) => { filterPos = e.target.value; draw(); };
      container.querySelector('#rep-risk').onchange = (e) => { filterRisk = e.target.value; draw(); };

      container.querySelector('#btn-dl-rekap-pdf').onclick = () => {
        NS.exportPdf.downloadRekapPdf(rows, filterDesc, stats, { lansiaSummaries: dataset.lansiaSummaries });
        NS.ui.toast('Laporan Rekap PDF lengkap berhasil diunduh.', 'success');
      };

      container.querySelector('#btn-dl-rekap-xlsx').onclick = () => {
        const scopedIds = new Set(dataset.activeLansia.map((l) => l.id));
        const scopedKehadiran = kehadiranList.filter((k) => scopedIds.has(k.lansiaId));
        const scopedEvals = evaluations.filter((ev) => scopedIds.has(ev.lansiaId));

        NS.exportExcel.downloadLaporanPosyanduExcel({
          lansiaList,
          exams,
          kehadiranList: scopedKehadiran,
          evaluations: scopedEvals,
          lansiaMap,
          dateFrom: filterFrom,
          dateTo: filterTo,
          filterLansiaId,
          filterPos,
          filterRisk,
          fileSuffix: filterLansiaId !== 'ALL' ? (lansiaMap[filterLansiaId]?.nama || 'Individu') : 'Posyandu'
        });
        NS.ui.toast('Laporan Excel (.xlsx) 5 sheet lengkap berhasil diunduh.', 'success');
      };

      container.querySelectorAll('[data-ind-pdf]').forEach((b) => {
        b.onclick = () => {
          const lid = b.getAttribute('data-ind-pdf');
          const l = lansiaMap[lid];
          if (!l) return;
          NS.exportPdf.downloadIndividuPdf(l, normalizedExams.filter((x) => x.lansiaId === lid), tindakLanjut.filter((t) => t.lansiaId === lid), getExtraInfo(lid));
          NS.ui.toast(`Kartu PDF ${l.nama} diunduh.`, 'success');
        };
      });

      container.querySelectorAll('[data-ind-xlsx]').forEach((b) => {
        b.onclick = () => {
          const lid = b.getAttribute('data-ind-xlsx');
          const l = lansiaMap[lid];
          if (!l) return;
          NS.exportExcel.downloadIndividuExcel(l, normalizedExams.filter((x) => x.lansiaId === lid), tindakLanjut.filter((t) => t.lansiaId === lid), getExtraInfo(lid));
          NS.ui.toast(`Excel riwayat ${l.nama} diunduh.`, 'success');
        };
      });

      container.querySelector('#btn-add-edu').onclick = () => {
        NS.ui.openModal({
          title: 'Tambah Materi Edukasi Video / Musik',
          bodyHtml: `
            <form id="form-edu" class="form-grid">
              <div class="form-group">
                <label class="form-label">Jenis Media</label>
                <select class="form-select" name="tipe">
                  <option value="video">Video Edukasi</option>
                  <option value="musik">Musik / Audio Relaksasi</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Kategori</label>
                <input class="form-input" name="kategori" value="Edukasi Kesehatan" required />
              </div>
              <div class="form-group full">
                <label class="form-label">Judul Materi *</label>
                <input class="form-input" name="judul" required placeholder="Mis. Senam Jantung Sehat Lansia" />
              </div>
              <div class="form-group full">
                <label class="form-label">URL YouTube / File MP4 / MP3 *</label>
                <input class="form-input" name="urlOrPreset" required placeholder="https://www.youtube.com/watch?v=... atau tautan mp4/mp3" />
              </div>
              <div class="form-group full">
                <label class="form-label">Deskripsi Singkat</label>
                <textarea class="form-textarea" name="deskripsi"></textarea>
              </div>
              <div class="form-group full">
                <button type="submit" class="btn btn-primary">Simpan Konten Edukasi</button>
              </div>
            </form>
          `,
          onMount: (bodyEl) => {
            bodyEl.querySelector('#form-edu').onsubmit = async (ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.target);
              await NS.db.put('edukasi_media', {
                id: NS.utils.uid('edu'),
                tipe: String(fd.get('tipe')),
                judul: String(fd.get('judul')).trim(),
                kategori: String(fd.get('kategori')).trim(),
                durasi: 'Media Eksternal',
                deskripsi: String(fd.get('deskripsi') || '').trim(),
                sumber: 'url',
                urlOrPreset: String(fd.get('urlOrPreset')).trim(),
                panduanTeks: []
              });
              NS.ui.closeModal();
              NS.ui.toast('Konten edukasi ditambahkan ke Portal Lansia.', 'success');
              draw();
            };
          }
        });
      };

      container.querySelectorAll('[data-del-edu]').forEach((b) => {
        b.onclick = async () => {
          const id = b.getAttribute('data-del-edu');
          await NS.db.remove('edukasi_media', id);
          if (NS.seed && typeof NS.seed.markBuiltinDeleted === 'function') {
            NS.seed.markBuiltinDeleted(id);
          }
          NS.ui.toast('Konten edukasi dihapus.', 'info');
          draw();
        };
      });

      const syncCfgBtn = container.querySelector('#btn-open-sync-cfg');
      if (syncCfgBtn && NS.app && typeof NS.app.openSyncModal === 'function') {
        syncCfgBtn.onclick = () => NS.app.openSyncModal(draw);
      }

      container.querySelector('#btn-backup-json').onclick = async () => {
        const data = await NS.db.exportAllJson();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        NS.utils.downloadBlob(blob, `SILANSIA_Backup_${NS.utils.todayISO()}.json`);
        NS.ui.toast('Cadangan JSON berhasil diekspor.', 'success');
      };

      container.querySelector('#inp-restore-json').onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          await NS.db.importAllJson(parsed);
          NS.ui.toast('Data berhasil dipulihkan dari cadangan!', 'success');
          draw();
        } catch (err) {
          NS.ui.toast(`Gagal memulihkan: ${err.message}`, 'error');
        }
      };

      container.querySelector('#btn-reset-data').onclick = () => {
        NS.ui.confirmDialog('Kosongkan Data Responden', 'Seluruh data akun petugas, responden lansia, dan pemeriksaan akan dihapus agar Anda bisa memulai pengambilan data baru. Lanjutkan?', async () => {
          await NS.seed.resetAllData();
          NS.ui.toast('Seluruh data berhasil dikosongkan. Silakan muat ulang atau daftar akun baru.', 'success');
          window.location.reload();
        });
      };
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.petugasLaporan = { render };
})();
