(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const REMINDER_MESSAGES = [
    'Bagaimana kondisi kesehatan Bapak/Ibu hari ini?',
    'Yuk, catat keluhan kesehatan hari ini.',
    'Sudahkah Bapak/Ibu mengevaluasi kondisi kesehatan hari ini?'
  ];

  const KONDISI_OPTIONS = [
    { key: 'baik', label: 'Baik', cls: 'selected' },
    { key: 'cukup_baik', label: 'Cukup Baik', cls: 'selected-warn' },
    { key: 'kurang_baik', label: 'Kurang Baik', cls: 'selected-danger' }
  ];

  const TINGKAT_OPTIONS = [
    { key: 'ringan', label: 'Ringan', cls: 'selected' },
    { key: 'sedang', label: 'Sedang', cls: 'selected-warn' },
    { key: 'berat', label: 'Berat', cls: 'selected-danger' },
    { key: 'tidak_ada', label: 'Tidak Ada Keluhan', cls: 'selected' }
  ];

  const FREKUENSI_OPTIONS = [
    { key: 'jarang', label: 'Jarang' },
    { key: 'kadang', label: 'Kadang-kadang' },
    { key: 'sering', label: 'Sering' }
  ];

  const PERUBAHAN_OPTIONS = [
    { key: 'membaik', label: 'Membaik', cls: 'selected' },
    { key: 'tetap', label: 'Tetap', cls: 'selected-warn' },
    { key: 'memburuk', label: 'Memburuk', cls: 'selected-danger' }
  ];

  async function render(container, ctx) {
    NS.auth.assertRole(ctx.session, 'lansia');
    const lid = ctx.session.userId;
    const today = NS.utils.todayISO();

    let formState = {
      tanggal: today,
      kondisi: 'baik',
      keluhan: new Set(['Tidak ada keluhan']),
      keluhanLainnya: '',
      tingkatKeluhan: 'tidak_ada',
      frekuensi: 'jarang',
      perubahan: 'tetap',
      aktivitasTerganggu: new Set(['Tidak ada']),
      tindakan: new Set(['Beristirahat']),
      tindakanLainnya: '',
      catatan: ''
    };

    const draw = async () => {
      const evals = await NS.db.getByIndex('daily_evaluations', 'lansiaId', lid);
      const sortedDesc = [...evals].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
      const sortedAsc = [...sortedDesc].reverse();

      const hasToday = sortedDesc.some((e) => e.tanggal === today);
      const prefs = NS.views.lansiaProfil ? NS.views.lansiaProfil.getReminderPrefs(lid) : { enabled: true, snoozedDate: '' };
      const showReminder = prefs.enabled && !hasToday && prefs.snoozedDate !== today;
      const reminderText = REMINDER_MESSAGES[new Date().getDate() % REMINDER_MESSAGES.length];

      const latestEval = sortedDesc[0] || null;
      const prevEval = sortedDesc[1] || null;
      const weeklySummary = NS.clinical.summarizeWeeklyEvaluations(sortedAsc);

      const chartLabels = sortedAsc.map((e) => NS.utils.formatDateID(e.tanggal));
      const chartValues = sortedAsc.map((e) => {
        const s = NS.clinical.SEVERITY_SCORE[e.tingkatKeluhan];
        return Number.isFinite(s) ? s : 0;
      });

      const kondisiLabel = { baik: 'Baik', cukup_baik: 'Cukup Baik', kurang_baik: 'Kurang Baik' };
      const tingkatLabel = { tidak_ada: 'Tidak ada', ringan: 'Ringan', sedang: 'Sedang', berat: 'Berat' };
      const perubahanLabel = { membaik: 'Membaik', tetap: 'Tetap', memburuk: 'Memburuk' };
      const frekLabel = { jarang: 'Jarang', kadang: 'Kadang-kadang', sering: 'Sering' };

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:var(--text-2xl);">Evaluasi Kesehatan Harian</h1>
              <p style="margin:4px 0 0;color:var(--color-text-secondary);">
                Catat kondisi badan dan keluhan setiap hari agar Bapak/Ibu dan petugas kesehatan dapat memantau perkembangannya.
              </p>
            </div>
            <button type="button" class="btn btn-soft" id="ev-btn-prefs">
              ${NS.icons.withLabel('bell', prefs.enabled ? `Pengingat Aktif (${prefs.waktu || 'Pagi'})` : 'Pengingat Nonaktif', 18)}
            </button>
          </div>

          ${showReminder ? `
            <div class="alert-box info row-between" id="ev-reminder-banner">
              <div>
                <strong>Pengingat Harian:</strong> ${NS.utils.escapeHtml(reminderText)}
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="ev-snooze-today">Ingatkan Besok</button>
            </div>
          ` : ''}

          <form id="form-daily-eval" class="card stack-md">
            <div class="row-between">
              <h2 class="card-title">Isi Evaluasi Kesehatan Hari Ini</h2>
              <div class="form-group" style="min-width:190px;">
                <label class="form-label" for="ev-tanggal" style="font-size:var(--text-xs);">Tanggal Pencatatan</label>
                <input class="form-input" id="ev-tanggal" type="date" value="${NS.utils.escapeHtml(formState.tanggal)}" required />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">1. Bagaimana kondisi kesehatan hari ini?</label>
              <div class="choice-grid">
                ${KONDISI_OPTIONS.map((o) => `
                  <button type="button" class="choice-btn ${formState.kondisi === o.key ? o.cls : ''}" data-ev-kondisi="${o.key}">
                    ${NS.utils.escapeHtml(o.label)}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">2. Keluhan yang dirasakan (boleh pilih lebih dari satu)</label>
              <div class="choice-grid">
                ${NS.clinical.DAILY_COMPLAINTS.map((k) => `
                  <button type="button" class="choice-btn ${formState.keluhan.has(k) ? 'selected' : ''}" data-ev-keluhan="${NS.utils.escapeHtml(k)}">
                    ${NS.utils.escapeHtml(k)}
                  </button>
                `).join('')}
              </div>
              <input class="form-input" id="ev-keluhan-lain" type="text" placeholder="Keluhan lainnya (jika ada, tulis di sini)..." value="${NS.utils.escapeHtml(formState.keluhanLainnya)}" style="margin-top:8px;" />
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">3. Tingkat keluhan</label>
                <div class="choice-grid">
                  ${TINGKAT_OPTIONS.map((o) => `
                    <button type="button" class="choice-btn ${formState.tingkatKeluhan === o.key ? o.cls : ''}" data-ev-tingkat="${o.key}">
                      ${NS.utils.escapeHtml(o.label)}
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">4. Frekuensi keluhan</label>
                <div class="choice-grid">
                  ${FREKUENSI_OPTIONS.map((o) => `
                    <button type="button" class="choice-btn ${formState.frekuensi === o.key ? 'selected' : ''}" data-ev-frek="${o.key}">
                      ${NS.utils.escapeHtml(o.label)}
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">5. Perubahan keluhan dibandingkan hari sebelumnya</label>
              <div class="choice-grid">
                ${PERUBAHAN_OPTIONS.map((o) => `
                  <button type="button" class="choice-btn ${formState.perubahan === o.key ? o.cls : ''}" data-ev-ubah="${o.key}">
                    ${NS.utils.escapeHtml(o.label)}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">6. Aktivitas yang terganggu</label>
              <div class="choice-grid">
                ${NS.clinical.DAILY_ACTIVITIES_DISTURBED.map((a) => `
                  <button type="button" class="choice-btn ${formState.aktivitasTerganggu.has(a) ? 'selected' : ''}" data-ev-akt="${NS.utils.escapeHtml(a)}">
                    ${NS.utils.escapeHtml(a)}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">7. Tindakan yang sudah dilakukan</label>
              <div class="choice-grid">
                ${NS.clinical.DAILY_ACTIONS_TAKEN.map((t) => `
                  <button type="button" class="choice-btn ${formState.tindakan.has(t) ? 'selected' : ''}" data-ev-tind="${NS.utils.escapeHtml(t)}">
                    ${NS.utils.escapeHtml(t)}
                  </button>
                `).join('')}
              </div>
              <input class="form-input" id="ev-tindakan-lain" type="text" placeholder="Tindakan lainnya (jika memilih tindakan lainnya)..." value="${NS.utils.escapeHtml(formState.tindakanLainnya)}" style="margin-top:8px;" />
            </div>

            <div class="form-group">
              <label class="form-label" for="ev-catatan">8. Catatan tambahan mengenai kondisi yang dirasakan</label>
              <textarea class="form-textarea" id="ev-catatan" placeholder="Contoh: Kepala terasa agak berat di pagi hari setelah bangun tidur...">${NS.utils.escapeHtml(formState.catatan)}</textarea>
            </div>

            <div class="row-wrap">
              <button type="submit" class="btn btn-primary btn-lg" style="flex:1;">
                ${NS.icons.withLabel('check', 'Simpan Evaluasi Kesehatan Harian', 22)}
              </button>
              <button type="button" class="btn btn-accent btn-lg" id="ev-go-konsultasi">
                ${NS.icons.withLabel('chat', 'Hubungi Petugas Kesehatan', 20)}
              </button>
            </div>
          </form>

          <!-- Ringkasan & Grafik Aktual -->
          <div class="grid-2">
            <div class="card stack-sm">
              <h2 class="card-title">Perbandingan Keluhan Terbaru vs Sebelumnya</h2>
              ${!latestEval ? `
                <p style="margin:0;color:var(--color-text-muted);">Belum ada data evaluasi yang Anda isi.</p>
              ` : `
                <div class="stack-sm">
                  <div style="padding:12px;border:1.5px solid var(--color-primary-soft);border-radius:var(--radius-sm);background:var(--color-primary-tint);">
                    <div class="row-between">
                      <strong>Terbaru (${NS.utils.formatDateID(latestEval.tanggal)})</strong>
                      <span class="badge ${latestEval.kondisi === 'baik' ? 'badge-hijau' : latestEval.kondisi === 'cukup_baik' ? 'badge-kuning' : 'badge-merah'}">
                        ${NS.utils.escapeHtml(kondisiLabel[latestEval.kondisi] || latestEval.kondisi)}
                      </span>
                    </div>
                    <div style="font-size:var(--text-sm);margin-top:4px;">
                      Keluhan: <strong>${NS.utils.escapeHtml([...(latestEval.keluhan || []), latestEval.keluhanLainnya].filter(Boolean).join(', ') || 'Tidak ada')}</strong>
                      (${NS.utils.escapeHtml(tingkatLabel[latestEval.tingkatKeluhan] || '-')}, ${NS.utils.escapeHtml(perubahanLabel[latestEval.perubahan] || '-')})
                    </div>
                  </div>

                  ${prevEval ? `
                    <div style="padding:12px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                      <div class="row-between">
                        <strong>Sebelumnya (${NS.utils.formatDateID(prevEval.tanggal)})</strong>
                        <span class="badge badge-neutral">${NS.utils.escapeHtml(kondisiLabel[prevEval.kondisi] || prevEval.kondisi)}</span>
                      </div>
                      <div style="font-size:var(--text-sm);margin-top:4px;">
                        Keluhan: ${NS.utils.escapeHtml([...(prevEval.keluhan || []), prevEval.keluhanLainnya].filter(Boolean).join(', ') || 'Tidak ada')}
                        (${NS.utils.escapeHtml(tingkatLabel[prevEval.tingkatKeluhan] || '-')})
                      </div>
                    </div>
                  ` : `<p style="margin:0;font-size:var(--text-xs);color:var(--color-text-muted);">Isi evaluasi berikutnya untuk melihat perbandingan hari ke hari.</p>`}
                </div>
              `}
            </div>

            <div class="card stack-sm">
              <h2 class="card-title">Ringkasan Perkembangan Mingguan (7 Hari Terakhir)</h2>
              ${weeklySummary.total === 0 ? `
                <p style="margin:0;color:var(--color-text-muted);">Belum ada evaluasi dalam 7 hari terakhir.</p>
              ` : `
                <div class="row-wrap">
                  <span class="badge badge-info">Total Catatan: ${weeklySummary.total}x</span>
                  <span class="badge badge-hijau">Kondisi Baik: ${weeklySummary.baik}x</span>
                  <span class="badge badge-kuning">Cukup Baik: ${weeklySummary.cukup}x</span>
                  <span class="badge badge-merah">Kurang Baik: ${weeklySummary.kurang}x</span>
                </div>
                <div style="font-size:var(--text-sm);color:var(--color-text-secondary);margin-top:4px;">
                  <div>• Keluhan membaik: <strong>${weeklySummary.membaik}x</strong> • Memburuk: <strong>${weeklySummary.memburuk}x</strong></div>
                  <div>• Keluhan paling sering muncul: <strong>${NS.utils.escapeHtml(weeklySummary.topKeluhan.join(', ') || 'Tidak ada keluhan bermakna')}</strong></div>
                </div>
              `}
            </div>
          </div>

          ${NS.charts.renderMultiLineChart({
            title: 'Grafik Tingkat Keluhan Harian (Data Aktual Anda)',
            subtitle: 'Skala grafik: 0 = Tidak ada keluhan, 1 = Ringan, 2 = Sedang, 3 = Berat',
            labels: chartLabels,
            minY: 0,
            maxY: 3,
            series: [
              {
                label: 'Tingkat Keluhan (0=Tidak Ada, 1=Ringan, 2=Sedang, 3=Berat)',
                values: chartValues,
                color: '#0f766e',
                pointColor: (v) => (v >= 3 ? '#dc2626' : v === 2 ? '#d97706' : v === 1 ? '#0284c7' : '#15803d'),
                valueLabel: (v) => (v === 3 ? 'Berat' : v === 2 ? 'Sedang' : v === 1 ? 'Ringan' : 'Tidak Ada')
              }
            ],
            emptyText: 'Grafik akan muncul setelah Bapak/Ibu menyimpan evaluasi harian pertama.'
          })}

          <div class="card stack-md">
            <h2 class="card-title">Riwayat Evaluasi &amp; Tindakan Berdasarkan Tanggal (${sortedDesc.length})</h2>
            ${sortedDesc.length === 0 ? `
              <p style="margin:0;color:var(--color-text-muted);">Belum ada riwayat evaluasi kesehatan harian.</p>
            ` : `
              <div class="stack-sm">
                ${sortedDesc.map((ev) => {
                  const badgeCls = ev.kondisi === 'baik' ? 'hijau' : ev.kondisi === 'cukup_baik' ? 'kuning' : 'merah';
                  const kelStr = [...(ev.keluhan || []), ev.keluhanLainnya].filter(Boolean).join(', ') || 'Tidak ada';
                  const tindStr = [...(ev.tindakan || []), ev.tindakanLainnya].filter(Boolean).join(', ') || '-';
                  return `
                    <div style="padding:14px;border:1.5px solid var(--color-border);border-radius:var(--radius-md);background:var(--color-surface-muted);">
                      <div class="row-between">
                        <strong>${NS.utils.formatDateID(ev.tanggal)} ${ev.createdAt ? `• Pukul ${NS.utils.formatTimeHHMM(ev.createdAt)}` : ''}</strong>
                        <div class="row-wrap" style="gap:6px;">
                          ${NS.ui.statusBadge(badgeCls, `Kondisi: ${kondisiLabel[ev.kondisi] || ev.kondisi}`)}
                          <span class="badge ${ev.tingkatKeluhan === 'berat' ? 'badge-merah' : ev.tingkatKeluhan === 'sedang' ? 'badge-kuning' : 'badge-info'}">
                            Tingkat: ${NS.utils.escapeHtml(tingkatLabel[ev.tingkatKeluhan] || '-')}
                          </span>
                          <span class="badge ${ev.perubahan === 'memburuk' ? 'badge-merah' : ev.perubahan === 'membaik' ? 'badge-hijau' : 'badge-neutral'}">
                            ${NS.utils.escapeHtml(perubahanLabel[ev.perubahan] || '-')}
                          </span>
                        </div>
                      </div>
                      <div style="margin-top:8px;font-size:var(--text-sm);">
                        <div><strong>Keluhan:</strong> ${NS.utils.escapeHtml(kelStr)} (Frekuensi: ${NS.utils.escapeHtml(frekLabel[ev.frekuensi] || '-')})</div>
                        <div><strong>Aktivitas Terganggu:</strong> ${NS.utils.escapeHtml((ev.aktivitasTerganggu || []).join(', ') || 'Tidak ada')}</div>
                        <div><strong>Tindakan Dilakukan:</strong> ${NS.utils.escapeHtml(tindStr)}</div>
                        ${ev.catatan ? `<div><strong>Catatan:</strong> "${NS.utils.escapeHtml(ev.catatan)}"</div>` : ''}
                      </div>
                      ${ev.arahanPetugas ? `
                        <div class="chat-reply-box">
                          <strong>Arahan / Tindak Lanjut Petugas (${NS.utils.escapeHtml(ev.tindakLanjutOleh || 'Petugas')}):</strong>
                          <div>${NS.utils.escapeHtml(ev.arahanPetugas)}</div>
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>
      `;

      const snoozeBtn = container.querySelector('#ev-snooze-today');
      if (snoozeBtn && NS.views.lansiaProfil) {
        snoozeBtn.onclick = () => {
          NS.views.lansiaProfil.saveReminderPrefs(lid, { ...prefs, snoozedDate: today });
          NS.ui.toast('Pengingat hari ini disembunyikan.', 'info');
          draw();
        };
      }

      container.querySelector('#ev-btn-prefs').onclick = () => ctx.navigate('profil');
      container.querySelector('#ev-go-konsultasi').onclick = () => ctx.navigate('konsultasi');

      const syncInputValues = () => {
        const tEl = container.querySelector('#ev-tanggal');
        const klEl = container.querySelector('#ev-keluhan-lain');
        const tlEl = container.querySelector('#ev-tindakan-lain');
        const catEl = container.querySelector('#ev-catatan');
        if (tEl) formState.tanggal = tEl.value || today;
        if (klEl) formState.keluhanLainnya = klEl.value;
        if (tlEl) formState.tindakanLainnya = tlEl.value;
        if (catEl) formState.catatan = catEl.value;
      };

      container.querySelectorAll('[data-ev-kondisi]').forEach((b) => {
        b.onclick = () => {
          syncInputValues();
          formState.kondisi = b.getAttribute('data-ev-kondisi');
          draw();
        };
      });

      container.querySelectorAll('[data-ev-keluhan]').forEach((b) => {
        b.onclick = () => {
          syncInputValues();
          const val = b.getAttribute('data-ev-keluhan');
          if (val === 'Tidak ada keluhan') {
            formState.keluhan = new Set(['Tidak ada keluhan']);
            formState.tingkatKeluhan = 'tidak_ada';
          } else {
            formState.keluhan.delete('Tidak ada keluhan');
            if (formState.keluhan.has(val)) formState.keluhan.delete(val);
            else formState.keluhan.add(val);
            if (formState.keluhan.size === 0) formState.keluhan.add('Tidak ada keluhan');
            else if (formState.tingkatKeluhan === 'tidak_ada') formState.tingkatKeluhan = 'ringan';
          }
          draw();
        };
      });

      container.querySelectorAll('[data-ev-tingkat]').forEach((b) => {
        b.onclick = () => {
          syncInputValues();
          formState.tingkatKeluhan = b.getAttribute('data-ev-tingkat');
          draw();
        };
      });

      container.querySelectorAll('[data-ev-frek]').forEach((b) => {
        b.onclick = () => {
          syncInputValues();
          formState.frekuensi = b.getAttribute('data-ev-frek');
          draw();
        };
      });

      container.querySelectorAll('[data-ev-ubah]').forEach((b) => {
        b.onclick = () => {
          syncInputValues();
          formState.perubahan = b.getAttribute('data-ev-ubah');
          draw();
        };
      });

      container.querySelectorAll('[data-ev-akt]').forEach((b) => {
        b.onclick = () => {
          syncInputValues();
          const val = b.getAttribute('data-ev-akt');
          if (val === 'Tidak ada') {
            formState.aktivitasTerganggu = new Set(['Tidak ada']);
          } else {
            formState.aktivitasTerganggu.delete('Tidak ada');
            if (formState.aktivitasTerganggu.has(val)) formState.aktivitasTerganggu.delete(val);
            else formState.aktivitasTerganggu.add(val);
            if (formState.aktivitasTerganggu.size === 0) formState.aktivitasTerganggu.add('Tidak ada');
          }
          draw();
        };
      });

      container.querySelectorAll('[data-ev-tind]').forEach((b) => {
        b.onclick = () => {
          syncInputValues();
          const val = b.getAttribute('data-ev-tind');
          if (formState.tindakan.has(val)) formState.tindakan.delete(val);
          else formState.tindakan.add(val);
          draw();
        };
      });

      container.querySelector('#form-daily-eval').onsubmit = async (ev) => {
        ev.preventDefault();
        syncInputValues();

        const record = {
          id: NS.utils.uid('evl'),
          lansiaId: lid,
          tanggal: formState.tanggal || today,
          kondisi: formState.kondisi,
          keluhan: Array.from(formState.keluhan),
          keluhanLainnya: formState.keluhanLainnya.trim(),
          tingkatKeluhan: formState.tingkatKeluhan,
          frekuensi: formState.frekuensi,
          perubahan: formState.perubahan,
          aktivitasTerganggu: Array.from(formState.aktivitasTerganggu),
          tindakan: Array.from(formState.tindakan),
          tindakanLainnya: formState.tindakanLainnya.trim(),
          catatan: formState.catatan.trim(),
          createdAt: new Date().toISOString()
        };

        await NS.db.put('daily_evaluations', record);
        NS.ui.toast('Evaluasi kesehatan harian berhasil disimpan!', 'success');

        formState.keluhanLainnya = '';
        formState.tindakanLainnya = '';
        formState.catatan = '';
        draw();
      };
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.lansiaEvaluasi = { render, REMINDER_MESSAGES };
})();
