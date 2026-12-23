(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function render(container, ctx, params = {}) {
    NS.auth.assertRole(ctx.session, 'petugas');

    let selectedLansiaId = params.preselectLansiaId || 'ALL';

    const draw = async () => {
      const [lansiaList, evals] = await Promise.all([
        NS.db.getAll('lansia_profiles'),
        NS.db.getAll('daily_evaluations')
      ]);

      const activeLansia = lansiaList
        .filter((l) => l.statusAktif !== false)
        .sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
      const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));

      const filtered = [...evals]
        .filter((e) => selectedLansiaId === 'ALL' || e.lansiaId === selectedLansiaId)
        .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

      const alertList = evals.filter(
        (e) => e.perubahan === 'memburuk' || e.tingkatKeluhan === 'berat' || (e.perubahan === 'tetap' && e.tingkatKeluhan === 'sedang')
      );

      const selectedPerson = selectedLansiaId !== 'ALL' ? lansiaMap[selectedLansiaId] : null;
      const ascForChart = selectedPerson
        ? [...filtered].reverse()
        : [];

      const kondisiLabel = { baik: 'Baik', cukup_baik: 'Cukup Baik', kurang_baik: 'Kurang Baik' };
      const tingkatLabel = { tidak_ada: 'Tidak ada', ringan: 'Ringan', sedang: 'Sedang', berat: 'Berat' };
      const perubahanLabel = { membaik: 'Membaik', tetap: 'Tetap', memburuk: 'Memburuk' };

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Evaluasi Kesehatan Harian Lansia</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Pantau catatan keluhan harian lansia, identifikasi keluhan yang menetap atau memburuk, dan berikan arahan tindak lanjut.
              </p>
            </div>
            <button type="button" class="btn btn-soft" id="pe-go-tl">
              ${NS.icons.withLabel('bell', 'Buka Agenda Tindak Lanjut', 18)}
            </button>
          </div>

          ${alertList.length > 0 ? `
            <div class="card" style="border-left:6px solid var(--color-merah);">
              <h3 class="card-title" style="color:var(--color-merah);margin-bottom:8px;">
                Keluhan Menetap / Memburuk / Berat Perlu Perhatian (${alertList.length})
              </h3>
              <div class="stack-sm">
                ${alertList.slice(0, 5).map((ev) => {
                  const l = lansiaMap[ev.lansiaId] || {};
                  const kel = [...(ev.keluhan || []), ev.keluhanLainnya].filter(Boolean).join(', ');
                  return `
                    <div class="alert-box merah row-between">
                      <div>
                        <strong>${NS.utils.escapeHtml(l.nama || 'Lansia')}</strong> (${NS.utils.formatDateID(ev.tanggal)}) —
                        ${NS.utils.escapeHtml(kel)} • Tingkat: <strong>${NS.utils.escapeHtml(tingkatLabel[ev.tingkatKeluhan] || '-')}</strong> •
                        Perubahan: <strong>${NS.utils.escapeHtml(perubahanLabel[ev.perubahan] || '-')}</strong>
                      </div>
                      <button type="button" class="btn btn-primary btn-sm" data-pe-reply="${ev.id}">Beri Arahan</button>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <div class="card stack-md">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label" for="pe-filter-lansia">Pilih Nama Lansia</label>
                <select class="form-select" id="pe-filter-lansia">
                  <option value="ALL">Semua Lansia (${evals.length} Catatan)</option>
                  ${activeLansia.map((l) => {
                    const cnt = evals.filter((e) => e.lansiaId === l.id).length;
                    return `<option value="${l.id}" ${selectedLansiaId === l.id ? 'selected' : ''}>${NS.utils.escapeHtml(l.nama)} (${cnt} catatan)</option>`;
                  }).join('')}
                </select>
              </div>
              <div class="form-group" style="justify-content:end;">
                <div class="alert-box info" style="padding:10px 14px;">
                  Menampilkan <strong>${filtered.length}</strong> riwayat evaluasi harian.
                </div>
              </div>
            </div>
          </div>

          ${selectedPerson ? NS.charts.renderMultiLineChart({
            title: `Grafik Tingkat Keluhan Harian — ${selectedPerson.nama}`,
            subtitle: '0 = Tidak ada, 1 = Ringan, 2 = Sedang, 3 = Berat',
            labels: ascForChart.map((e) => NS.utils.formatDateID(e.tanggal)),
            minY: 0,
            maxY: 3,
            series: [
              {
                label: 'Tingkat Keluhan',
                values: ascForChart.map((e) => NS.clinical.SEVERITY_SCORE[e.tingkatKeluhan] ?? 0),
                color: '#0f766e',
                pointColor: (v) => (v >= 3 ? '#dc2626' : v === 2 ? '#d97706' : '#0f766e')
              }
            ],
            emptyText: 'Lansia ini belum mengisi evaluasi kesehatan harian.'
          }) : ''}

          <div class="stack-md">
            ${filtered.length === 0 ? `
              <div class="card"><p style="margin:0;color:var(--color-text-muted);">Belum ada data evaluasi kesehatan harian yang masuk.</p></div>
            ` : filtered.map((ev) => {
              const l = lansiaMap[ev.lansiaId] || {};
              const isAlert = ev.perubahan === 'memburuk' || ev.tingkatKeluhan === 'berat';
              const kelStr = [...(ev.keluhan || []), ev.keluhanLainnya].filter(Boolean).join(', ') || 'Tidak ada';
              const tindStr = [...(ev.tindakan || []), ev.tindakanLainnya].filter(Boolean).join(', ') || '-';
              return `
                <div class="card stack-sm" style="border-left:5px solid ${isAlert ? 'var(--color-merah)' : 'var(--color-primary)'};">
                  <div class="row-between">
                    <div>
                      <strong style="font-size:1.05rem;">${NS.utils.escapeHtml(l.nama || 'Lansia')}</strong>
                      <span style="color:var(--color-text-muted);margin-left:8px;">${NS.utils.formatDateID(ev.tanggal)}</span>
                    </div>
                    <div class="row-wrap" style="gap:6px;">
                      <span class="badge ${ev.kondisi === 'baik' ? 'badge-hijau' : ev.kondisi === 'cukup_baik' ? 'badge-kuning' : 'badge-merah'}">
                        Kondisi: ${NS.utils.escapeHtml(kondisiLabel[ev.kondisi] || ev.kondisi)}
                      </span>
                      <span class="badge ${ev.tingkatKeluhan === 'berat' ? 'badge-merah' : ev.tingkatKeluhan === 'sedang' ? 'badge-kuning' : 'badge-info'}">
                        Tingkat: ${NS.utils.escapeHtml(tingkatLabel[ev.tingkatKeluhan] || '-')}
                      </span>
                      <span class="badge ${ev.perubahan === 'memburuk' ? 'badge-merah' : ev.perubahan === 'membaik' ? 'badge-hijau' : 'badge-neutral'}">
                        ${NS.utils.escapeHtml(perubahanLabel[ev.perubahan] || '-')}
                      </span>
                    </div>
                  </div>
                  <div style="font-size:0.92rem;">
                    <div><strong>Keluhan:</strong> ${NS.utils.escapeHtml(kelStr)}</div>
                    <div><strong>Aktivitas Terganggu:</strong> ${NS.utils.escapeHtml((ev.aktivitasTerganggu || []).join(', ') || 'Tidak ada')}</div>
                    <div><strong>Tindakan yang Sudah Dilakukan Lansia:</strong> ${NS.utils.escapeHtml(tindStr)}</div>
                    ${ev.catatan ? `<div><strong>Catatan Lansia:</strong> "${NS.utils.escapeHtml(ev.catatan)}"</div>` : ''}
                  </div>
                  ${ev.arahanPetugas ? `
                    <div class="chat-reply-box">
                      <strong>Arahan Petugas (${NS.utils.escapeHtml(ev.tindakLanjutOleh || 'Petugas')}):</strong>
                      <div>${NS.utils.escapeHtml(ev.arahanPetugas)}</div>
                    </div>
                  ` : ''}
                  <div class="row-wrap">
                    <button type="button" class="btn btn-primary btn-sm" data-pe-reply="${ev.id}">
                      ${ev.arahanPetugas ? 'Perbarui Arahan Kesehatan' : 'Berikan Tindak Lanjut / Arahan'}
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      container.querySelector('#pe-go-tl').onclick = () => ctx.navigate('tindaklanjut');
      container.querySelector('#pe-filter-lansia').onchange = (e) => {
        selectedLansiaId = e.target.value;
        draw();
      };

      container.querySelectorAll('[data-pe-reply]').forEach((btn) => {
        btn.onclick = () => {
          const evItem = evals.find((x) => x.id === btn.getAttribute('data-pe-reply'));
          if (!evItem) return;
          const person = lansiaMap[evItem.lansiaId] || {};
          NS.ui.openModal({
            title: `Tindak Lanjut Evaluasi: ${person.nama || 'Lansia'}`,
            bodyHtml: `
              <form id="form-pe-arahan" class="stack-md">
                <div class="alert-box info">
                  <strong>Keluhan (${NS.utils.formatDateID(evItem.tanggal)}):</strong>
                  ${NS.utils.escapeHtml([...(evItem.keluhan || []), evItem.keluhanLainnya].filter(Boolean).join(', ') || 'Tidak ada')}
                </div>
                <div class="form-group">
                  <label class="form-label">Arahan / Tindak Lanjut Kesehatan untuk Lansia *</label>
                  <textarea class="form-textarea" name="arahan" required placeholder="Tuliskan arahan kesehatan, jadwal kontrol, atau saran kunjungan...">${NS.utils.escapeHtml(evItem.arahanPetugas || '')}</textarea>
                </div>
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                  <input type="checkbox" name="addTl" checked />
                  <span style="font-size:0.9rem;">Simpan juga ke daftar agenda <strong>Tindak Lanjut &amp; Rujukan</strong></span>
                </label>
                <button type="submit" class="btn btn-primary btn-lg">Simpan Arahan ke Akun Lansia</button>
              </form>
            `,
            onMount: (bodyEl) => {
              bodyEl.querySelector('#form-pe-arahan').onsubmit = async (ev) => {
                ev.preventDefault();
                const fd = new FormData(ev.target);
                const arahan = String(fd.get('arahan') || '').trim();
                await NS.db.put('daily_evaluations', {
                  ...evItem,
                  arahanPetugas: arahan,
                  tindakLanjutOleh: ctx.session.nama,
                  arahanAt: new Date().toISOString()
                });
                if (fd.get('addTl') === 'on') {
                  await NS.db.put('tindak_lanjut', {
                    id: NS.utils.uid('tl'),
                    lansiaId: evItem.lansiaId,
                    pemeriksaanId: '',
                    prioritas: evItem.tingkatKeluhan === 'berat' || evItem.perubahan === 'memburuk' ? 'tinggi' : 'sedang',
                    jenis: 'edukasi',
                    judul: `Tindak Lanjut Evaluasi Harian (${NS.utils.formatDateID(evItem.tanggal)})`,
                    deskripsi: arahan,
                    targetTanggal: NS.utils.addDaysISO(2),
                    status: 'proses',
                    petugasNama: ctx.session.nama,
                    riwayatIntervensi: [],
                    createdAt: new Date().toISOString()
                  });
                }
                NS.ui.closeModal();
                NS.ui.toast('Arahan kesehatan tersimpan dan langsung terlihat di akun lansia.', 'success');
                draw();
              };
            }
          });
        };
      });
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.petugasEvaluasi = { render };
})();
