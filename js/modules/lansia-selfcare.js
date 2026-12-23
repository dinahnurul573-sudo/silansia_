(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const SYMPTOM_CHOICES = [
    'Pusing', 'Sakit kepala', 'Nyeri', 'Lemas', 'Mudah lelah', 'Sesak', 'Gangguan tidur', 'Tidak ada keluhan'
  ];

  async function render(container, ctx, params = {}) {
    NS.auth.assertRole(ctx.session, 'lansia');

    const validTabs = ['maintenance', 'monitoring', 'management', 'confidence', 'polamakan'];
    let activeTab = validTabs.includes(params.initialTab) ? params.initialTab : 'maintenance';
    const lid = ctx.session.userId;

    const draw = async () => {
      const today = NS.utils.todayISO();
      const [lansiaProfile, scLogs, scEntries, meds, exams, tlList, foodLogs] = await Promise.all([
        NS.db.getById('lansia_profiles', lid),
        NS.db.getByIndex('self_care_logs', 'lansiaId', lid),
        NS.db.getByIndex('self_care_entries', 'lansiaId', lid),
        NS.db.getByIndex('medications', 'lansiaId', lid),
        NS.db.getByIndex('pemeriksaan', 'lansiaId', lid),
        NS.db.getByIndex('tindak_lanjut', 'lansiaId', lid),
        NS.db.getByIndex('food_logs', 'lansiaId', lid)
      ]);

      const todayId = `sc_${lid}_${today}`;
      const todayLog = scLogs.find((s) => s.id === todayId) || {
        id: todayId,
        lansiaId: lid,
        tanggal: today,
        checklist: {},
        confidenceStatus: {}
      };

      const maintItems = NS.clinical.SCCII_MAINTENANCE_ITEMS;
      const monItems = NS.clinical.SCCII_MONITORING_ITEMS;
      const mgmtItems = NS.clinical.SCCII_MANAGEMENT_ITEMS;
      const confItems = NS.clinical.SCCII_CONFIDENCE_ITEMS;

      const doneMaintCount = maintItems.filter((h) => Boolean(todayLog.checklist?.[h.key])).length;
      const maintPct = Math.round((doneMaintCount / maintItems.length) * 100);

      const sortedLogs = [...scLogs].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
      const monEntries = scEntries
        .filter((e) => e.aspek === 'monitoring')
        .sort((a, b) => (b.createdAt || b.tanggal || '').localeCompare(a.createdAt || a.tanggal || ''));
      const mgmtEntries = scEntries
        .filter((e) => e.aspek === 'management')
        .sort((a, b) => (b.createdAt || b.tanggal || '').localeCompare(a.createdAt || a.tanggal || ''));

      const latestExam = [...exams].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))[0];

      const todayFoodId = `food_${lid}_${today}`;
      const todayFood = foodLogs.find((f) => f.id === todayFoodId) || {
        id: todayFoodId,
        lansiaId: lid,
        tanggal: today,
        items: []
      };
      const dietEval = NS.clinical.evaluateDailyDiet(todayFood.items || [], lansiaProfile?.riwayatPenyakit || []);

      container.innerHTML = `
        <div class="stack-lg">
          <div>
            <h1 style="margin:0;font-size:var(--text-2xl);">Perawatan Diri Sehari-hari</h1>
            <p style="margin:4px 0 0;color:var(--color-text-secondary);">
              Panduan dan catatan mudah untuk menjaga kesehatan, memantau keadaan badan, melakukan tindakan saat ada keluhan, dan menjaga semangat merawat diri.
            </p>
          </div>

          <div class="tab-bar" style="width:100%;">
            <button type="button" class="tab-btn ${activeTab === 'maintenance' ? 'active' : ''}" data-sc-tab="maintenance" style="flex:1;">
              1. Menjaga Kesehatan
            </button>
            <button type="button" class="tab-btn ${activeTab === 'monitoring' ? 'active' : ''}" data-sc-tab="monitoring" style="flex:1;">
              2. Pantau Kondisi Badan
            </button>
            <button type="button" class="tab-btn ${activeTab === 'management' ? 'active' : ''}" data-sc-tab="management" style="flex:1;">
              3. Saat Ada Keluhan
            </button>
            <button type="button" class="tab-btn ${activeTab === 'confidence' ? 'active' : ''}" data-sc-tab="confidence" style="flex:1;">
              4. Keyakinan Diri
            </button>
            <button type="button" class="tab-btn ${activeTab === 'polamakan' ? 'active' : ''}" data-sc-tab="polamakan" style="flex:1;">
              Catatan Makan (${dietEval.status === 'sehat' ? 'Sehat' : dietEval.status === 'cukup' ? 'Cukup' : 'Cek'})
            </button>
          </div>

          ${activeTab === 'maintenance' ? `
            <div class="card stack-md">
              <div class="row-between">
                <div>
                  <h2 class="card-title">1. Menjaga Kesehatan Sehari-hari (${NS.utils.formatDateID(today)})</h2>
                  <p style="margin:4px 0 0;color:var(--color-text-secondary);">
                    Sentuh kotak kebiasaan sehat di bawah ini jika sudah Bapak/Ibu lakukan hari ini.
                  </p>
                </div>
                <span class="badge ${maintPct >= 80 ? 'badge-hijau' : maintPct >= 50 ? 'badge-kuning' : 'badge-info'}" style="font-size:var(--text-sm);padding:8px 14px;">
                  ${doneMaintCount} dari ${maintItems.length} Selesai (${maintPct}%)
                </span>
              </div>

              <div class="progress-track">
                <div class="progress-fill" style="width:${maintPct}%;"></div>
              </div>

              <div class="stack-sm">
                ${maintItems.map((h, idx) => {
                  const checked = Boolean(todayLog.checklist?.[h.key]);
                  return `
                    <label class="checklist-item ${checked ? 'checked' : ''}">
                      <div style="display:flex;align-items:center;gap:14px;">
                        <span style="font-size:1.85rem;">${h.icon}</span>
                        <div>
                          <div style="font-weight:700;">${idx + 1}. ${NS.utils.escapeHtml(h.title)}</div>
                          <div style="font-size:var(--text-xs);color:var(--color-text-secondary);">${NS.utils.escapeHtml(h.desc)}</div>
                        </div>
                      </div>
                      <input type="checkbox" data-habit="${h.key}" ${checked ? 'checked' : ''} style="width:28px;height:28px;accent-color:var(--color-primary);cursor:pointer;flex-shrink:0;" />
                    </label>
                  `;
                }).join('')}
              </div>

              <div style="border-top:1px solid var(--color-border);padding-top:14px;">
                <h3 style="margin:0 0 10px;font-size:var(--text-base);">Catatan Kebiasaan Sehat 7 Hari Terakhir</h3>
                <div class="row-wrap">
                  ${sortedLogs.slice(0, 7).map((l) => {
                    const cnt = maintItems.filter((h) => l.checklist?.[h.key]).length;
                    return `<span class="badge ${cnt >= 5 ? 'badge-hijau' : cnt >= 3 ? 'badge-kuning' : 'badge-neutral'}">${NS.utils.formatDateID(l.tanggal)}: ${cnt}/${maintItems.length}</span>`;
                  }).join('') || '<span style="color:var(--color-text-muted);">Belum ada catatan hari sebelumnya.</span>'}
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'monitoring' ? `
            <div class="stack-md">
              <div class="card stack-sm">
                <h2 class="card-title">2. Memantau Kondisi Badan &amp; Gejala</h2>
                <p style="margin:0;color:var(--color-text-secondary);">
                  Gunakan 6 hal berikut untuk memperhatikan perubahan tubuh dan reaksi obat setiap hari:
                </p>
                <div class="grid-2">
                  ${monItems.map((m, idx) => `
                    <div style="padding:12px 14px;border:1.5px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                      <div style="font-weight:700;">${idx + 1}. ${NS.utils.escapeHtml(m.title)}</div>
                      <div style="font-size:var(--text-xs);color:var(--color-text-secondary);margin-top:2px;">${NS.utils.escapeHtml(m.desc)}</div>
                    </div>
                  `).join('')}
                </div>
              </div>

              <div class="grid-2" style="align-items:start;">
                <form id="form-sc-monitoring" class="card stack-md">
                  <h3 class="card-title">Catat Keluhan &amp; Pemantauan Kondisi</h3>
                  <div class="form-group">
                    <label class="form-label">Pilih Gejala atau Keluhan yang Dirasakan</label>
                    <div class="choice-grid" id="mon-symptom-grid">
                      ${SYMPTOM_CHOICES.map((g) => `
                        <button type="button" class="choice-btn" data-mon-sym="${NS.utils.escapeHtml(g)}">${NS.utils.escapeHtml(g)}</button>
                      `).join('')}
                    </div>
                  </div>
                  <div class="form-grid">
                    <div class="form-group">
                      <label class="form-label">Tingkat Kelelahan Saat Aktivitas</label>
                      <select class="form-select" name="kelelahan">
                        <option value="Tidak mudah lelah">Tidak mudah lelah</option>
                        <option value="Sedikit lebih cepat lelah">Sedikit lebih cepat lelah</option>
                        <option value="Sangat cepat lelah">Sangat cepat lelah</option>
                      </select>
                    </div>
                    <div class="form-group">
                      <label class="form-label">Apakah Ada Efek Samping Obat?</label>
                      <select class="form-select" name="efekObat">
                        <option value="Tidak ada">Tidak ada</option>
                        <option value="Ada keluhan setelah minum obat">Ya, ada keluhan setelah minum obat</option>
                      </select>
                    </div>
                    <div class="form-group">
                      <label class="form-label">Tensi di Rumah (opsional)</label>
                      <input class="form-input" name="tensiRumah" placeholder="Contoh: 130/80" />
                    </div>
                    <div class="form-group">
                      <label class="form-label">Berat Badan (opsional)</label>
                      <input class="form-input" name="bbRumah" type="text" inputmode="decimal" placeholder="Kosong / -" />
                    </div>
                    <div class="form-group full">
                      <label class="form-label">Keterangan Keluhan atau Perubahan Kondisi</label>
                      <textarea class="form-textarea" name="keterangan" placeholder="Ceritakan perubahan yang Anda rasakan hari ini..."></textarea>
                    </div>
                  </div>
                  <button type="submit" class="btn btn-primary btn-lg">
                    ${NS.icons.withLabel('check', 'Simpan Catatan Pemantauan', 20)}
                  </button>
                </form>

                <div class="card stack-md">
                  <h3 class="card-title">Riwayat Pemantauan &amp; Keluhan (${monEntries.length})</h3>
                  ${monEntries.length === 0 ? `
                    <p style="color:var(--color-text-muted);margin:0;">Belum ada catatan pemantauan yang disimpan.</p>
                  ` : `
                    <div class="stack-sm">
                      ${monEntries.slice(0, 8).map((en) => `
                        <div style="padding:12px;border:1.5px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                          <div class="row-between">
                            <strong>${NS.utils.formatDateID(en.tanggal)}</strong>
                            <span class="badge ${en.efekObat && en.efekObat !== 'Tidak ada' ? 'badge-kuning' : 'badge-info'}">
                              ${NS.utils.escapeHtml(en.kelelahan || 'Terpantau')}
                            </span>
                          </div>
                          <div style="margin-top:6px;font-weight:700;">
                            Gejala: ${NS.utils.escapeHtml((en.gejala || []).join(', ') || 'Tidak ada keluhan')}
                          </div>
                          ${en.tensiRumah || en.bbRumah ? `
                            <div style="font-size:var(--text-xs);color:var(--color-text-secondary);margin-top:2px;">
                              Tensi: ${NS.utils.escapeHtml(en.tensiRumah || '-')} • BB: ${NS.utils.escapeHtml(String(en.bbRumah || '-'))} kg
                            </div>
                          ` : ''}
                          ${en.efekObat && en.efekObat !== 'Tidak ada' ? `
                            <div style="font-size:var(--text-xs);color:var(--color-kuning);margin-top:2px;"><strong>Efek obat:</strong> ${NS.utils.escapeHtml(en.efekObat)}</div>
                          ` : ''}
                          ${en.keterangan ? `<div style="font-size:var(--text-xs);margin-top:4px;">"${NS.utils.escapeHtml(en.keterangan)}"</div>` : ''}
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'management' ? `
            <div class="stack-md">
              <div class="alert-box kuning">
                <strong>Aturan Keamanan Minum Obat:</strong> Minumlah obat hanya sesuai resep dan arahan dokter/petugas kesehatan.
                <strong>Jangan mengubah takaran atau menghentikan obat sendiri.</strong>
              </div>

              <div class="card stack-sm">
                <h2 class="card-title">3. Tindakan Saat Mengalami Keluhan</h2>
                <div class="grid-2">
                  ${mgmtItems.map((m, idx) => `
                    <div style="padding:12px 14px;border:1.5px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                      <div style="font-weight:700;">${idx + 1}. ${NS.utils.escapeHtml(m.title)}</div>
                      <div style="font-size:var(--text-xs);color:var(--color-text-secondary);margin-top:2px;">${NS.utils.escapeHtml(m.desc)}</div>
                    </div>
                  `).join('')}
                </div>
              </div>

              <div class="grid-2" style="align-items:start;">
                <form id="form-sc-management" class="card stack-md">
                  <h3 class="card-title">Catat Tindakan yang Sudah Dilakukan</h3>
                  <div class="form-group">
                    <label class="form-label">Keluhan yang Dialami *</label>
                    <input class="form-input" name="keluhanDialami" required placeholder="Contoh: Pusing ringan atau pegal di tengkuk" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Tindakan yang Sudah Dilakukan (Boleh pilih lebih dari satu)</label>
                    <div class="stack-sm">
                      ${mgmtItems.map((m) => `
                        <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1.5px solid var(--color-border);border-radius:var(--radius-sm);cursor:pointer;">
                          <input type="checkbox" name="tindakanKeys" value="${NS.utils.escapeHtml(m.title)}" style="width:22px;height:22px;accent-color:var(--color-primary);" />
                          <span style="font-size:var(--text-sm);font-weight:600;">${NS.utils.escapeHtml(m.title)}</span>
                        </label>
                      `).join('')}
                    </div>
                  </div>
                  <div class="form-grid">
                    <div class="form-group">
                      <label class="form-label">Sudah Menghubungi Petugas Kesehatan?</label>
                      <select class="form-select" name="sudahHubungi">
                        <option value="Belum">Belum menghubungi petugas</option>
                        <option value="Sudah">Sudah menghubungi / konsultasi petugas</option>
                      </select>
                    </div>
                    <div class="form-group">
                      <label class="form-label">Apakah Tindakan Membantu Kondisi Anda?</label>
                      <select class="form-select" name="evaluasiHasil">
                        <option value="Membantu memperbaiki kondisi">Ya, membantu memperbaiki kondisi</option>
                        <option value="Cukup membantu">Cukup membantu</option>
                        <option value="Belum membantu">Belum membantu (perlu arahan petugas)</option>
                      </select>
                    </div>
                    <div class="form-group full">
                      <label class="form-label">Catatan Tambahan</label>
                      <textarea class="form-textarea" name="catatan" placeholder="Tuliskan hasil setelah beristirahat atau arahan petugas..."></textarea>
                    </div>
                  </div>
                  <div class="row-wrap">
                    <button type="submit" class="btn btn-primary btn-lg" style="flex:1;">
                      ${NS.icons.withLabel('check', 'Simpan Catatan Tindakan', 20)}
                    </button>
                    <button type="button" class="btn btn-accent btn-lg" id="sc-go-konsultasi">
                      ${NS.icons.withLabel('chat', 'Hubungi Petugas', 20)}
                    </button>
                  </div>
                </form>

                <div class="stack-md">
                  <div class="card stack-md">
                    <h3 class="card-title">Riwayat Tindakan Saat Ada Keluhan (${mgmtEntries.length})</h3>
                    ${mgmtEntries.length === 0 ? `
                      <p style="color:var(--color-text-muted);margin:0;">Belum ada catatan tindakan yang disimpan.</p>
                    ` : `
                      <div class="stack-sm">
                        ${mgmtEntries.slice(0, 6).map((en) => `
                          <div style="padding:12px;border:1.5px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                            <div class="row-between">
                              <strong>${NS.utils.formatDateID(en.tanggal)}</strong>
                              <span class="badge ${en.sudahHubungi === 'Sudah' ? 'badge-hijau' : 'badge-kuning'}">
                                Hubungi Petugas: ${NS.utils.escapeHtml(en.sudahHubungi || 'Belum')}
                              </span>
                            </div>
                            <div style="margin-top:4px;"><strong>Keluhan:</strong> ${NS.utils.escapeHtml(en.keluhanDialami)}</div>
                            <div style="font-size:var(--text-xs);color:var(--color-text-secondary);margin-top:2px;">
                              <strong>Tindakan:</strong> ${NS.utils.escapeHtml((en.tindakanList || []).join('; ') || '-')}
                            </div>
                            <div style="font-size:var(--text-xs);margin-top:4px;">
                              <strong>Evaluasi:</strong> ${NS.utils.escapeHtml(en.evaluasiHasil || '-')}
                            </div>
                          </div>
                        `).join('')}
                      </div>
                    `}
                  </div>

                  <div class="card stack-md">
                    <div class="row-between">
                      <h3 class="card-title">Daftar Obat Sesuai Instruksi Petugas</h3>
                      <button type="button" class="btn btn-soft btn-sm" id="btn-add-med">+ Catat Obat Resep</button>
                    </div>
                    ${meds.length === 0 ? `<p style="color:var(--color-text-muted);margin:0;">Belum ada obat rutin dicatat.</p>` : `
                      <div class="stack-sm">
                        ${meds.map((m) => {
                          const takenToday = (m.logKepatuhan && m.logKepatuhan[today]) || [];
                          return `
                            <div style="padding:12px;border:1.5px solid var(--color-border);border-radius:var(--radius-sm);">
                              <div class="row-between">
                                <strong>${NS.utils.escapeHtml(m.namaObat)}</strong>
                                <span class="badge badge-info">${NS.utils.escapeHtml(m.dosis)}</span>
                              </div>
                              <div style="font-size:var(--text-xs);color:var(--color-text-secondary);margin:4px 0 8px;">
                                Aturan pakai: ${NS.utils.escapeHtml(m.aturanMinum || 'Sesuai instruksi dokter/petugas')}
                              </div>
                              <div class="row-wrap">
                                ${(m.jadwalWaktu || ['pagi']).map((w) => {
                                  const isTaken = takenToday.includes(w);
                                  return `
                                    <button type="button" class="btn btn-sm ${isTaken ? 'btn-primary' : 'btn-secondary'}" data-med-id="${m.id}" data-med-time="${w}">
                                      ${isTaken ? 'Sudah Diminum' : 'Belum Diminum'} (${w})
                                    </button>
                                  `;
                                }).join('')}
                              </div>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    `}
                  </div>
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'confidence' ? `
            <div class="card stack-md">
              <div class="row-between">
                <div>
                  <h2 class="card-title">4. Keyakinan &amp; Semangat Merawat Diri</h2>
                  <p style="margin:4px 0 0;color:var(--color-text-secondary);">
                    Tips mudah dan pengingat positif agar Bapak/Ibu semakin yakin dan tenang dalam merawat kesehatan sehari-hari.
                  </p>
                </div>
                <button type="button" class="btn btn-soft" id="btn-speak-conf-all">
                  ${NS.icons.withLabel('speaker', 'Bacakan Pengingat Semangat', 20)}
                </button>
              </div>

              <div class="grid-2">
                ${confItems.map((c, idx) => {
                  const status = todayLog.confidenceStatus?.[c.key] || '';
                  return `
                    <div class="card stack-sm" style="border-left:5px solid ${status === 'yakin' ? 'var(--color-hijau)' : status === 'bantu' ? 'var(--color-kuning)' : 'var(--color-primary)'};">
                      <div style="font-weight:800;font-size:var(--text-base);">${idx + 1}. ${NS.utils.escapeHtml(c.title)}</div>
                      <div style="font-size:var(--text-sm);color:var(--color-text-secondary);">
                        <strong>Tips Praktis:</strong> ${NS.utils.escapeHtml(c.tip)}
                      </div>
                      <div class="alert-box info" style="padding:10px 12px;font-size:var(--text-xs);">
                        <strong>Pengingat:</strong> ${NS.utils.escapeHtml(c.reminder)}
                      </div>
                      <div class="row-wrap">
                        <button type="button" class="btn btn-sm ${status === 'yakin' ? 'btn-primary' : 'btn-secondary'}" data-conf-key="${c.key}" data-conf-val="yakin">
                          Saya Merasa Yakin
                        </button>
                        <button type="button" class="btn btn-sm ${status === 'bantu' ? 'btn-accent' : 'btn-soft'}" data-conf-key="${c.key}" data-conf-val="bantu">
                          Perlu Bantuan Petugas
                        </button>
                        <button type="button" class="btn btn-sm btn-secondary" data-conf-speak="${idx}">
                          ${NS.icons.withLabel('speaker', 'Dengar', 16)}
                        </button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <div class="alert-box hijau row-between">
                <span>Butuh pendampingan atau ingin bertanya agar lebih yakin merawat kesehatan di rumah?</span>
                <button type="button" class="btn btn-primary" id="conf-go-konsultasi">
                  ${NS.icons.withLabel('chat', 'Konsultasi dengan Petugas', 18)}
                </button>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'polamakan' ? `
            <div class="grid-2" style="align-items:start;">
              <div class="card stack-md">
                <h2 class="card-title">Catatan Makanan yang Dimakan Hari Ini</h2>
                <div class="form-group">
                  <label class="form-label" for="food-waktu">Waktu Makan</label>
                  <select class="form-select" id="food-waktu">
                    <option value="Pagi">Sarapan Pagi</option>
                    <option value="Siang">Makan Siang</option>
                    <option value="Malam">Makan Malam</option>
                    <option value="Camilan">Camilan / Minuman</option>
                  </select>
                </div>
                <div class="row-wrap">
                  ${NS.clinical.FOOD_CATALOG.map((item) => `
                    <button type="button" class="btn btn-sm ${item.tag === 'sehat' ? 'btn-soft' : 'btn-secondary'}" data-quick-food="${item.id}">
                      ${NS.utils.escapeHtml(item.nama)}
                    </button>
                  `).join('')}
                </div>
                <form id="form-custom-food" class="stack-sm" style="border-top:1px solid var(--color-border);padding-top:12px;">
                  <div class="form-grid">
                    <input class="form-input" name="nama" placeholder="Tulis makanan lainnya..." required />
                    <select class="form-select" name="tag">
                      <option value="sehat">Sayur / Buah / Lauk Sehat</option>
                      <option value="netral">Nasi / Roti / Kentang</option>
                      <option value="kurang">Manis / Asin / Gorengan / Santan</option>
                    </select>
                  </div>
                  <button type="submit" class="btn btn-primary">+ Tambah ke Catatan Makan</button>
                </form>
              </div>

              <div class="card stack-md">
                <div class="row-between">
                  <h2 class="card-title">Penilaian Makanan Hari Ini</h2>
                  ${NS.ui.statusBadge(dietEval.status === 'sehat' ? 'hijau' : dietEval.status === 'cukup' ? 'kuning' : 'merah', dietEval.label)}
                </div>
                <div class="alert-box ${dietEval.status === 'sehat' ? 'hijau' : dietEval.status === 'cukup' ? 'kuning' : 'merah'}">
                  <strong>${NS.utils.escapeHtml(dietEval.ringkasan)}</strong>
                  ${dietEval.saran.length > 0 ? `<ul style="margin:6px 0 0;padding-left:18px;">${dietEval.saran.map((s) => `<li>${NS.utils.escapeHtml(s)}</li>`).join('')}</ul>` : ''}
                </div>
                <div class="stack-sm">
                  ${(todayFood.items || []).map((it) => `
                    <div class="row-between" style="padding:10px;border:1px solid var(--color-border);border-radius:var(--radius-sm);">
                      <div><strong>${NS.utils.escapeHtml(it.waktu)}:</strong> ${NS.utils.escapeHtml(it.nama)}</div>
                      <button type="button" class="btn btn-danger btn-sm" data-del-food="${it.id}">Hapus</button>
                    </div>
                  `).join('') || '<p style="color:var(--color-text-muted);margin:0;">Belum ada makanan dicatat hari ini.</p>'}
                </div>
              </div>
            </div>
          ` : ''}
        </div>
      `;

      container.querySelectorAll('[data-sc-tab]').forEach((b) => {
        b.onclick = () => {
          activeTab = b.getAttribute('data-sc-tab');
          draw();
        };
      });

      if (activeTab === 'maintenance') {
        container.querySelectorAll('[data-habit]').forEach((chk) => {
          chk.onchange = async () => {
            const key = chk.getAttribute('data-habit');
            const updated = {
              ...todayLog,
              checklist: { ...(todayLog.checklist || {}), [key]: chk.checked }
            };
            await NS.db.put('self_care_logs', updated);
            NS.ui.toast('Checklist pemeliharaan perawatan diri disimpan!', 'success');
            draw();
          };
        });
      }

      if (activeTab === 'monitoring') {
        const pickedSymptoms = new Set();
        container.querySelectorAll('[data-mon-sym]').forEach((btn) => {
          btn.onclick = () => {
            const sym = btn.getAttribute('data-mon-sym');
            if (sym === 'Tidak ada keluhan') {
              pickedSymptoms.clear();
              pickedSymptoms.add(sym);
            } else {
              pickedSymptoms.delete('Tidak ada keluhan');
              if (pickedSymptoms.has(sym)) pickedSymptoms.delete(sym);
              else pickedSymptoms.add(sym);
            }
            container.querySelectorAll('[data-mon-sym]').forEach((b) => {
              b.classList.toggle('selected', pickedSymptoms.has(b.getAttribute('data-mon-sym')));
            });
          };
        });

        const monForm = container.querySelector('#form-sc-monitoring');
        monForm.onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(monForm);
          const rec = {
            id: NS.utils.uid('sce'),
            lansiaId: lid,
            aspek: 'monitoring',
            tanggal: today,
            gejala: pickedSymptoms.size > 0 ? Array.from(pickedSymptoms) : ['Tidak ada keluhan'],
            kelelahan: String(fd.get('kelelahan') || 'Tidak mudah lelah'),
            efekObat: String(fd.get('efekObat') || 'Tidak ada'),
            tensiRumah: String(fd.get('tensiRumah') || '').trim(),
            bbRumah: NS.utils.toExamNum(fd.get('bbRumah')),
            keterangan: String(fd.get('keterangan') || '').trim(),
            createdAt: new Date().toISOString()
          };
          await NS.db.put('self_care_entries', rec);
          NS.ui.toast('Catatan pemantauan keluhan berhasil disimpan.', 'success');
          draw();
        };
      }

      if (activeTab === 'management') {
        const goKons = container.querySelector('#sc-go-konsultasi');
        if (goKons) goKons.onclick = () => ctx.navigate('konsultasi');

        const mgmtForm = container.querySelector('#form-sc-management');
        mgmtForm.onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(mgmtForm);
          const rec = {
            id: NS.utils.uid('sce'),
            lansiaId: lid,
            aspek: 'management',
            tanggal: today,
            keluhanDialami: String(fd.get('keluhanDialami') || '').trim(),
            tindakanList: fd.getAll('tindakanKeys').map(String),
            sudahHubungi: String(fd.get('sudahHubungi') || 'Belum'),
            evaluasiHasil: String(fd.get('evaluasiHasil') || 'Membantu memperbaiki kondisi'),
            catatan: String(fd.get('catatan') || '').trim(),
            createdAt: new Date().toISOString()
          };
          await NS.db.put('self_care_entries', rec);
          NS.ui.toast('Tindakan pengelolaan perawatan diri tersimpan.', 'success');
          draw();
        };

        container.querySelectorAll('[data-med-id]').forEach((btn) => {
          btn.onclick = async () => {
            const medId = btn.getAttribute('data-med-id');
            const timeSlot = btn.getAttribute('data-med-time');
            const med = meds.find((x) => x.id === medId);
            if (!med) return;
            const logs = { ...(med.logKepatuhan || {}) };
            const dayList = new Set(logs[today] || []);
            if (dayList.has(timeSlot)) dayList.delete(timeSlot);
            else dayList.add(timeSlot);
            logs[today] = Array.from(dayList);
            await NS.db.put('medications', { ...med, logKepatuhan: logs });
            NS.ui.toast(`Catatan minum obat ${med.namaObat} (${timeSlot}) diperbarui.`, 'success');
            draw();
          };
        });

        const addMedBtn = container.querySelector('#btn-add-med');
        if (addMedBtn) {
          addMedBtn.onclick = () => {
            NS.ui.openModal({
              title: 'Catat Obat Sesuai Resep Dokter/Petugas',
              bodyHtml: `
                <form id="form-med" class="stack-md">
                  <div class="alert-box info">Catat obat sesuai resep dokter atau arahan petugas. Jangan mengubah takaran sendiri.</div>
                  <div class="form-group">
                    <label class="form-label">Nama Obat *</label>
                    <input class="form-input" name="namaObat" required placeholder="Contoh: Amlodipine 5 mg" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Takaran Sesuai Resep *</label>
                    <input class="form-input" name="dosis" required placeholder="Contoh: 1 tablet" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Jadwal Minum</label>
                    <div class="row-wrap">
                      <label><input type="checkbox" name="waktu" value="pagi" checked /> Pagi</label>
                      <label><input type="checkbox" name="waktu" value="siang" /> Siang</label>
                      <label><input type="checkbox" name="waktu" value="malam" /> Malam</label>
                    </div>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Aturan Pakai</label>
                    <input class="form-input" name="aturanMinum" placeholder="Contoh: Sesudah makan" />
                  </div>
                  <button type="submit" class="btn btn-primary btn-lg">Simpan Jadwal Obat</button>
                </form>
              `,
              onMount: (bodyEl) => {
                bodyEl.querySelector('#form-med').onsubmit = async (ev) => {
                  ev.preventDefault();
                  const fd = new FormData(ev.target);
                  const waktus = fd.getAll('waktu');
                  await NS.db.put('medications', {
                    id: NS.utils.uid('med'),
                    lansiaId: lid,
                    namaObat: String(fd.get('namaObat')).trim(),
                    dosis: String(fd.get('dosis')).trim(),
                    jadwalWaktu: waktus.length > 0 ? waktus : ['pagi'],
                    aturanMinum: String(fd.get('aturanMinum') || '').trim(),
                    aktif: true,
                    logKepatuhan: {}
                  });
                  NS.ui.closeModal();
                  NS.ui.toast('Obat berhasil ditambahkan.', 'success');
                  draw();
                };
              }
            });
          };
        }
      }

      if (activeTab === 'confidence') {
        container.querySelectorAll('[data-conf-key]').forEach((btn) => {
          btn.onclick = async () => {
            const key = btn.getAttribute('data-conf-key');
            const val = btn.getAttribute('data-conf-val');
            const updated = {
              ...todayLog,
              confidenceStatus: { ...(todayLog.confidenceStatus || {}), [key]: val }
            };
            await NS.db.put('self_care_logs', updated);
            if (val === 'bantu') {
              NS.ui.toast('Tercatat perlu pendampingan. Silakan gunakan Konsultasi Kesehatan jika ingin bertanya.', 'info');
            } else {
              NS.ui.toast('Bagus sekali! Tetap semangat merawat kesehatan diri.', 'success');
            }
            draw();
          };
        });

        container.querySelectorAll('[data-conf-speak]').forEach((btn) => {
          btn.onclick = () => {
            const item = confItems[Number(btn.getAttribute('data-conf-speak'))];
            if (item) {
              NS.audio.speak(`${item.title}. Tips: ${item.tip} ${item.reminder}`);
            }
          };
        });

        const speakAllBtn = container.querySelector('#btn-speak-conf-all');
        if (speakAllBtn) {
          speakAllBtn.onclick = () => {
            NS.audio.speak('Bapak dan Ibu, setiap langkah kecil merawat diri hari ini sangat berharga. Tetap rutin minum obat sesuai anjuran, perhatikan perubahan tubuh, dan jangan ragu menghubungi petugas kesehatan bila membutuhkan arahan.');
          };
        }

        const goKons = container.querySelector('#conf-go-konsultasi');
        if (goKons) goKons.onclick = () => ctx.navigate('konsultasi');
      }

      if (activeTab === 'polamakan') {
        const addFoodItem = async (entry) => {
          const items = [...(todayFood.items || []), { id: NS.utils.uid('fi'), ...entry }];
          await NS.db.put('food_logs', { ...todayFood, items });
          NS.ui.toast(`Ditambahkan: ${entry.nama}`, 'success');
          draw();
        };

        container.querySelectorAll('[data-quick-food]').forEach((btn) => {
          btn.onclick = () => {
            const catItem = NS.clinical.FOOD_CATALOG.find((c) => c.id === btn.getAttribute('data-quick-food'));
            if (!catItem) return;
            const waktu = container.querySelector('#food-waktu').value || 'Siang';
            addFoodItem({
              waktu,
              catalogId: catItem.id,
              nama: catItem.nama,
              kategori: catItem.kategori,
              tag: catItem.tag
            });
          };
        });

        container.querySelector('#form-custom-food').onsubmit = (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          const waktu = container.querySelector('#food-waktu').value || 'Siang';
          const tag = String(fd.get('tag') || 'netral');
          addFoodItem({
            waktu,
            catalogId: '',
            nama: String(fd.get('nama') || '').trim(),
            kategori: tag === 'sehat' ? 'sayur' : 'lainnya',
            tag
          });
        };

        container.querySelectorAll('[data-del-food]').forEach((btn) => {
          btn.onclick = async () => {
            const fid = btn.getAttribute('data-del-food');
            const items = (todayFood.items || []).filter((i) => i.id !== fid);
            await NS.db.put('food_logs', { ...todayFood, items });
            NS.ui.toast('Catatan makanan dihapus.', 'info');
            draw();
          };
        });
      }
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.lansiaSelfCare = { render };
})();
