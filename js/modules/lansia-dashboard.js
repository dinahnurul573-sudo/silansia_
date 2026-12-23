(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function renderSideSummary(sideContainer, ctx) {
    if (!sideContainer) return;
    const lid = ctx.session.userId;
    const [lansia, exams, jadwals, scLogs, meds, tlList, evals, consults] = await Promise.all([
      NS.db.getById('lansia_profiles', lid),
      NS.db.getByIndex('pemeriksaan', 'lansiaId', lid),
      NS.db.getAll('jadwal_posbindu'),
      NS.db.getByIndex('self_care_logs', 'lansiaId', lid),
      NS.db.getByIndex('medications', 'lansiaId', lid),
      NS.db.getByIndex('tindak_lanjut', 'lansiaId', lid),
      NS.db.getByIndex('daily_evaluations', 'lansiaId', lid),
      NS.db.getByIndex('consultations', 'lansiaId', lid)
    ]);

    const sortedExams = [...exams]
      .map((ex) => NS.clinical.normalizeExam(ex, lansia?.jenisKelamin))
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
    const latestExam = sortedExams[0];

    const today = NS.utils.todayISO();
    const todaySc = scLogs.find((s) => s.tanggal === today);
    const checklist = todaySc?.checklist || {};
    const totalMaint = NS.clinical.SCCII_MAINTENANCE_ITEMS.length;
    const doneCount = NS.clinical.SCCII_MAINTENANCE_ITEMS.filter((it) => Boolean(checklist[it.key])).length;
    const scPct = Math.round((doneCount / totalMaint) * 100);

    const todayEval = evals.find((e) => e.tanggal === today);
    const latestConsult = [...consults].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];

    const upcomingJadwal = jadwals
      .filter((j) => j.status !== 'selesai')
      .sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || ''))[0];

    const pendingTl = tlList.filter((t) => t.status !== 'selesai');

    sideContainer.innerHTML = `
      <div class="row-between">
        <strong style="font-size:var(--text-base);color:var(--color-primary);">
          ${NS.icons.withLabel('chart', 'Ringkasan Kesehatan', 20)}
        </strong>
      </div>

      <div class="side-stat-card stack-sm">
        <div class="kpi-label">Pemeriksaan Terakhir</div>
        ${latestExam ? `
          <div>${NS.ui.statusBadge(latestExam.statusRisiko, latestExam.klasifikasi?.overallLabel)}</div>
          <div style="font-size:var(--text-xs);color:var(--color-text-secondary);">
            ${NS.utils.formatDateID(latestExam.tanggal)}<br>
            Tensi: <strong>${NS.utils.formatBP(latestExam.ttv?.sistolik, latestExam.ttv?.diastolik)}</strong><br>
            Berat: <strong>${NS.utils.formatExamVal(latestExam.antropometri?.bb, 'kg')}</strong> • Gula: <strong>${NS.utils.formatExamVal(latestExam.lab?.gulaDarah, 'mg/dL')}</strong>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="side-btn-grafik">Lihat Grafik Saya</button>
        ` : `
          <div style="font-size:var(--text-xs);color:var(--color-text-muted);">Belum ada hasil pemeriksaan dari petugas.</div>
        `}
      </div>

      <div class="side-stat-card stack-sm">
        <div class="kpi-label">Perawatan Diri Hari Ini</div>
        <div style="font-weight:700;font-size:var(--text-sm);">${doneCount} dari ${totalMaint} Aktivitas (${scPct}%)</div>
        <div class="progress-track" style="height:10px;">
          <div class="progress-fill" style="width:${scPct}%;"></div>
        </div>
        <div style="font-size:var(--text-xs);color:var(--color-text-secondary);">
          Obat rutin: <strong>${meds.filter((m) => m.aktif !== false).length} obat</strong>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="side-btn-sc">Isi Perawatan Diri</button>
      </div>

      <div class="side-stat-card stack-sm">
        <div class="kpi-label">Evaluasi Harian &amp; Konsultasi</div>
        <div style="font-size:var(--text-xs);">
          Evaluasi hari ini: ${todayEval
            ? `<span class="badge badge-hijau">Sudah Diisi</span>`
            : `<span class="badge badge-kuning">Belum Diisi</span>`}
        </div>
        <div style="font-size:var(--text-xs);">
          Konsultasi: ${latestConsult
            ? `<span class="badge badge-info">${NS.utils.escapeHtml(latestConsult.status)}</span>`
            : `<span class="badge badge-neutral">Belum Ada</span>`}
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-soft btn-sm" id="side-btn-eval">Evaluasi</button>
          <button type="button" class="btn btn-soft btn-sm" id="side-btn-konsul">Konsultasi</button>
        </div>
      </div>

      ${upcomingJadwal ? `
        <div class="side-stat-card" style="border-left:4px solid var(--color-primary);">
          <div class="kpi-label">Jadwal Posyandu Lansia</div>
          <strong style="font-size:var(--text-xs);">${NS.utils.escapeHtml(upcomingJadwal.judul)}</strong>
          <div style="font-size:var(--text-xs);color:var(--color-text-secondary);margin-top:4px;">
            Tanggal: ${NS.utils.formatDateID(upcomingJadwal.tanggal)} (${upcomingJadwal.waktuMulai})<br>
            Tempat: ${NS.utils.escapeHtml(upcomingJadwal.lokasi)}
          </div>
        </div>
      ` : ''}

      ${pendingTl.length > 0 ? `
        <div class="alert-box kuning" style="padding:10px 12px;font-size:var(--text-xs);">
          <strong>Arahan Petugas:</strong>
          <ul style="margin:4px 0 0;padding-left:16px;">
            ${pendingTl.slice(0, 2).map((t) => `<li>${NS.utils.escapeHtml(t.judul)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}
    `;

    const bGrafik = sideContainer.querySelector('#side-btn-grafik');
    if (bGrafik) bGrafik.onclick = () => ctx.navigate('grafik');
    sideContainer.querySelector('#side-btn-sc').onclick = () => ctx.navigate('selfcare-maintenance');
    sideContainer.querySelector('#side-btn-eval').onclick = () => ctx.navigate('evaluasi');
    sideContainer.querySelector('#side-btn-konsul').onclick = () => ctx.navigate('konsultasi');
  }

  async function render(container, ctx) {
    NS.auth.assertRole(ctx.session, 'lansia');
    const lid = ctx.session.userId;
    const today = NS.utils.todayISO();

    const [lansia, mediaList, tlList, evals, consults] = await Promise.all([
      NS.db.getById('lansia_profiles', lid),
      NS.db.getAll('edukasi_media'),
      NS.db.getByIndex('tindak_lanjut', 'lansiaId', lid),
      NS.db.getByIndex('daily_evaluations', 'lansiaId', lid),
      NS.db.getByIndex('consultations', 'lansiaId', lid)
    ]);

    const usia = lansia?.usia || NS.utils.calcAge(lansia?.tanggalLahir, ctx.session.usia);
    const petugasEdu = mediaList.filter(
      (m) => m.tipe === 'video' && m.sumber !== 'builtin' && !m.isBuiltin && (!m.targetLansiaId || m.targetLansiaId === 'all' || m.targetLansiaId === lid)
    );
    const pendingTl = tlList.filter((t) => t.status !== 'selesai');

    const hasTodayEval = evals.some((e) => e.tanggal === today);
    const prefs = NS.views.lansiaProfil ? NS.views.lansiaProfil.getReminderPrefs(lid) : { enabled: true, snoozedDate: '' };
    const showReminder = prefs.enabled && !hasTodayEval && prefs.snoozedDate !== today;
    const reminderMessages = NS.views.lansiaEvaluasi?.REMINDER_MESSAGES || ['Bagaimana kondisi kesehatan Bapak/Ibu hari ini?'];
    const reminderMsg = reminderMessages[new Date().getDate() % reminderMessages.length];

    const repliedConsults = consults.filter((c) => Array.isArray(c.balasanList) && c.balasanList.length > 0);

    container.innerHTML = `
      <div class="stack-lg">
        <div class="elderly-banner">
          <div>
            <div style="font-size:var(--text-sm);opacity:0.92;">Selamat Datang di SILANSIA</div>
            <h1 style="margin:4px 0 6px;font-size:var(--text-2xl);">Halo, ${NS.utils.escapeHtml(lansia?.nama || ctx.session.nama)}</h1>
            <div style="font-size:var(--text-base);opacity:0.95;">
              Usia ${usia} Tahun • ${NS.utils.escapeHtml(lansia?.alamat || ctx.session.alamat)}
            </div>
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-lg" style="background:#ffffff;color:#0f766e;" id="lns-go-edukasi">
              ${NS.icons.withLabel('video', 'Tonton Video Edukasi', 22)}
            </button>
          </div>
        </div>

        ${showReminder ? `
          <div class="card row-between" style="border-left:6px solid var(--color-accent);background:var(--color-accent-soft);">
            <div>
              <div style="font-weight:800;font-size:var(--text-lg);color:#0c4a6e;">
                ${NS.icons.withLabel('bell', reminderMsg, 22)}
              </div>
              <div style="font-size:var(--text-sm);color:#0369a1;margin-top:4px;">
                Catat kondisi badan dan keluhan hari ini agar tetap terpantau.
              </div>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-primary btn-lg" id="home-go-eval">Isi Evaluasi Hari Ini</button>
              <button type="button" class="btn btn-secondary btn-sm" id="home-snooze-eval">Nanti Saja</button>
            </div>
          </div>
        ` : ''}

        ${repliedConsults.length > 0 ? `
          <div class="alert-box hijau row-between">
            <div>
              <strong>Ada Balasan Konsultasi dari Petugas Kesehatan (${repliedConsults.length})</strong>
              <div style="font-size:var(--text-sm);margin-top:2px;">
                Petugas sudah menanggapi pesan konsultasi Bapak/Ibu.
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="home-go-konsul">Baca Balasan</button>
          </div>
        ` : ''}

        ${petugasEdu.length > 0 ? `
          <div class="card stack-md" style="border-left:6px solid var(--color-hijau);">
            <div class="row-between">
              <div>
                <h2 class="card-title">Video &amp; Hasil Edukasi dari Petugas untuk Anda</h2>
                <p style="margin:2px 0 0;font-size:var(--text-sm);color:var(--color-text-muted);">
                  Petugas kesehatan menambahkan panduan berikut untuk Bapak/Ibu.
                </p>
              </div>
              <span class="badge badge-hijau">${petugasEdu.length} Materi</span>
            </div>
            <div class="stack-sm">
              ${petugasEdu.map((v) => `
                <div class="row-between" style="padding:14px;border:1.5px solid var(--color-hijau-border);border-radius:var(--radius-md);background:var(--color-hijau-bg);">
                  <div style="flex:1;">
                    <div class="row-wrap">
                      <strong style="font-size:var(--text-base);">${NS.utils.escapeHtml(v.judul)}</strong>
                      <span class="badge badge-info">${NS.utils.escapeHtml(v.petugasNama || 'Petugas')}</span>
                    </div>
                    <div style="font-size:var(--text-sm);color:var(--color-text-secondary);margin-top:4px;">
                      ${NS.utils.escapeHtml(v.hasilEdukasi || v.deskripsi || '')}
                    </div>
                  </div>
                  <button type="button" class="btn btn-primary" data-open-edu="${v.id}">
                    ${NS.icons.withLabel('play', 'Putar Video', 18)}
                  </button>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${pendingTl.length > 0 ? `
          <div class="alert-box kuning">
            <strong>Arahan Tindak Lanjut dari Petugas Kesehatan:</strong>
            <ul style="margin:6px 0 0;padding-left:20px;">
              ${pendingTl.map((t) => `<li><strong>${NS.utils.escapeHtml(t.judul)}</strong> — ${NS.utils.escapeHtml(t.deskripsi)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div class="card">
          <h2 class="card-title" style="margin-bottom:6px;">Pilih Menu Kesehatan Anda</h2>
          <p style="margin:0 0 16px;font-size:var(--text-sm);color:var(--color-text-secondary);">
            Sentuh salah satu tombol besar di bawah ini sesuai kebutuhan Bapak/Ibu hari ini.
          </p>
          <div class="grid-2">
            <button type="button" class="btn btn-primary btn-lg" style="flex-direction:column;height:auto;padding:22px;" data-nav="grafik">
              ${NS.icons.svg('chart', 32)}
              <span style="font-size:var(--text-lg);">Grafik Kesehatan Saya</span>
              <small style="font-weight:400;opacity:0.92;">Lihat perubahan tekanan darah dan berat badan</small>
            </button>

            <button type="button" class="btn btn-accent btn-lg" style="flex-direction:column;height:auto;padding:22px;" data-nav="edukasi">
              ${NS.icons.svg('video', 32)}
              <span style="font-size:var(--text-lg);">Edukasi Kesehatan</span>
              <small style="font-weight:400;opacity:0.92;">Video pola makan, obat, hipertensi, dan materi sehat lansia</small>
            </button>

            <button type="button" class="btn btn-secondary btn-lg" style="flex-direction:column;height:auto;padding:22px;border-color:var(--color-primary);" data-nav="selfcare-maintenance">
              ${NS.icons.svg('heart', 32)}
              <span style="font-size:var(--text-lg);">Perawatan Diri</span>
              <small style="font-weight:400;color:var(--color-text-secondary);">Kebiasaan sehat, pantau badan, tindakan keluhan &amp; keyakinan diri</small>
            </button>

            <button type="button" class="btn btn-secondary btn-lg" style="flex-direction:column;height:auto;padding:22px;border-color:var(--color-accent);" data-nav="evaluasi">
              ${NS.icons.svg('clipboard', 32)}
              <span style="font-size:var(--text-lg);">Evaluasi Kesehatan Harian</span>
              <small style="font-weight:400;color:var(--color-text-secondary);">Catat keluhan dan kondisi badan setiap hari</small>
            </button>

            <button type="button" class="btn btn-whatsapp btn-lg" style="flex-direction:column;height:auto;padding:22px;" data-nav="konsultasi">
              ${NS.icons.svg('chat', 32)}
              <span style="font-size:var(--text-lg);">Konsultasi Kesehatan</span>
              <small style="font-weight:400;opacity:0.92;">Hubungi kader/perawat atau kirim pertanyaan</small>
            </button>

            <button type="button" class="btn btn-secondary btn-lg" style="flex-direction:column;height:auto;padding:22px;" data-nav="pemeriksaan">
              ${NS.icons.svg('stethoscope', 32)}
              <span style="font-size:var(--text-lg);">Riwayat Pemeriksaan</span>
              <small style="font-weight:400;color:var(--color-text-secondary);">Lihat seluruh catatan hasil periksa Posyandu</small>
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#lns-go-edukasi').onclick = () => ctx.navigate('edukasi');
    const hEval = container.querySelector('#home-go-eval');
    if (hEval) hEval.onclick = () => ctx.navigate('evaluasi');
    const hSnooze = container.querySelector('#home-snooze-eval');
    if (hSnooze && NS.views.lansiaProfil) {
      hSnooze.onclick = () => {
        NS.views.lansiaProfil.saveReminderPrefs(lid, { ...prefs, snoozedDate: today });
        render(container, ctx);
      };
    }
    const hKonsul = container.querySelector('#home-go-konsul');
    if (hKonsul) hKonsul.onclick = () => ctx.navigate('konsultasi');

    container.querySelectorAll('[data-open-edu]').forEach((b) => {
      b.onclick = () => ctx.navigate('edukasi', { selectedVideoId: b.getAttribute('data-open-edu') });
    });
    container.querySelectorAll('[data-nav]').forEach((b) => {
      b.onclick = () => ctx.navigate(b.getAttribute('data-nav'));
    });
  }

  NS.views = NS.views || {};
  NS.views.lansiaDashboard = { render, renderSideSummary };
})();
