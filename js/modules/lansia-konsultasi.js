(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const KATEGORI_KELUHAN = [
    'Tekanan darah',
    'Pusing',
    'Nyeri',
    'Gangguan tidur',
    'Kelelahan',
    'Keluhan lainnya'
  ];

  const STATUS_META = {
    terkirim: { badge: 'kuning', label: 'Terkirim (Menunggu Petugas)' },
    ditindaklanjuti: { badge: 'info', label: 'Sedang Ditindaklanjuti' },
    selesai: { badge: 'hijau', label: 'Selesai' }
  };

  async function render(container, ctx) {
    NS.auth.assertRole(ctx.session, 'lansia');
    const lid = ctx.session.userId;

    const draw = async () => {
      const [petugasList, consultList, lansia] = await Promise.all([
        NS.db.getAll('users_petugas'),
        NS.db.getByIndex('consultations', 'lansiaId', lid),
        NS.db.getById('lansia_profiles', lid)
      ]);

      const sortedConsults = [...consultList].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      container.innerHTML = `
        <div class="stack-lg">
          <div>
            <h1 style="margin:0;font-size:var(--text-2xl);">Konsultasi Kesehatan</h1>
            <p style="margin:4px 0 0;color:var(--color-text-secondary);">
              Hubungi kader, perawat, atau petugas kesehatan ketika Bapak/Ibu mengalami keluhan atau membutuhkan informasi kesehatan.
            </p>
          </div>

          <div class="emergency-box" role="alert">
            ${NS.icons.svg('alert', 28)}
            <div>
              <strong>Bukan Layanan Kegawatdaruratan Medis:</strong>
              Menu konsultasi ini untuk pendampingan dan pertanyaan kesehatan rutin.
              Jika Bapak/Ibu mengalami <strong>nyeri dada hebat, sesak napas berat, pingsan, kejang, atau kelemahan mendadak</strong>,
              segera minta bantuan keluarga menuju <strong>IGD Puskesmas/Rumah Sakit terdekat</strong> atau hubungi layanan darurat <strong>119 / 112</strong>.
            </div>
          </div>

          <div class="card stack-md">
            <div>
              <h2 class="card-title">Kontak Kader / Perawat / Petugas Kesehatan</h2>
              <p style="margin:4px 0 0;font-size:var(--text-sm);color:var(--color-text-secondary);">
                Pilih petugas yang sedang bertugas untuk menghubungi langsung lewat WhatsApp atau Telepon.
              </p>
            </div>

            ${petugasList.length === 0 ? `
              <div class="alert-box info">
                Belum ada data kontak petugas terdaftar di perangkat ini. Anda tetap dapat mengirim pesan konsultasi di formulir di bawah ini.
              </div>
            ` : `
              <div class="grid-2">
                ${petugasList.map((ptg) => {
                  const waUrl = NS.utils.formatWhatsAppUrl(
                    ptg.noHp,
                    `Halo ${ptg.nama}, saya ${lansia?.nama || ctx.session.nama} ingin berkonsultasi mengenai kondisi kesehatan saya.`
                  );
                  const cleanTel = String(ptg.noHp || '').replace(/[^\d+]/g, '');
                  return `
                    <div style="padding:14px;border:1.5px solid var(--color-border);border-radius:var(--radius-md);background:var(--color-surface-muted);" class="stack-sm">
                      <div>
                        <strong style="font-size:var(--text-lg);">${NS.utils.escapeHtml(ptg.nama)}</strong>
                        <div style="font-size:var(--text-sm);color:var(--color-text-secondary);">
                          ${NS.utils.escapeHtml(ptg.jabatan || 'Petugas Kesehatan')} • ${NS.utils.escapeHtml(ptg.puskesmas || 'Posbindu')}
                        </div>
                        <div style="font-size:var(--text-sm);margin-top:4px;">
                          Kontak: <strong>${ptg.noHp ? NS.utils.escapeHtml(ptg.noHp) : 'Nomor belum diisi oleh petugas'}</strong>
                        </div>
                      </div>
                      <div class="row-wrap">
                        ${waUrl ? `
                          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">
                            ${NS.icons.withLabel('whatsapp', 'Hubungi WhatsApp', 20)}
                          </a>
                        ` : `
                          <button type="button" class="btn btn-secondary" disabled>WhatsApp Belum Tersedia</button>
                        `}
                        ${cleanTel ? `
                          <a href="tel:${NS.utils.escapeHtml(cleanTel)}" class="btn btn-accent">
                            ${NS.icons.withLabel('phone', 'Telepon Petugas', 20)}
                          </a>
                        ` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>

          <div class="grid-2" style="align-items:start;">
            <form id="form-konsultasi" class="card stack-md">
              <h2 class="card-title">Kirim Pesan Konsultasi ke Petugas</h2>
              <p style="margin:0;font-size:var(--text-sm);color:var(--color-text-secondary);">
                Pesan Anda bersifat pribadi dan hanya dapat dilihat oleh Bapak/Ibu serta petugas kesehatan yang berwenang.
              </p>

              <div class="form-group">
                <label class="form-label" for="kons-kategori">Kategori Keluhan / Topik *</label>
                <select class="form-select" id="kons-kategori" name="kategori" required>
                  ${KATEGORI_KELUHAN.map((k) => `<option value="${NS.utils.escapeHtml(k)}">${NS.utils.escapeHtml(k)}</option>`).join('')}
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="kons-pesan">Pertanyaan atau Keluhan yang Dirasakan *</label>
                <textarea class="form-textarea" id="kons-pesan" name="pesan" required placeholder="Tuliskan keluhan, sudah berapa hari dirasakan, dan apa yang ingin ditanyakan kepada petugas..."></textarea>
              </div>

              <button type="submit" class="btn btn-primary btn-lg">
                ${NS.icons.withLabel('chat', 'Kirim Konsultasi ke Petugas', 20)}
              </button>
            </form>

            <div class="card stack-md">
              <h2 class="card-title">Riwayat Konsultasi Saya (${sortedConsults.length})</h2>
              ${sortedConsults.length === 0 ? `
                <p style="margin:0;color:var(--color-text-muted);">Belum ada riwayat konsultasi yang dikirim.</p>
              ` : `
                <div class="stack-sm">
                  ${sortedConsults.map((c) => {
                    const st = STATUS_META[c.status] || STATUS_META.terkirim;
                    const replies = Array.isArray(c.balasanList) ? c.balasanList : [];
                    return `
                      <div style="padding:14px;border:1.5px solid var(--color-border);border-radius:var(--radius-md);background:var(--color-surface-muted);">
                        <div class="row-between">
                          <span class="badge badge-info">${NS.utils.escapeHtml(c.kategori)}</span>
                          <span class="badge badge-${st.badge}">${NS.utils.escapeHtml(st.label)}</span>
                        </div>
                        <div style="font-size:var(--text-xs);color:var(--color-text-muted);margin-top:4px;">
                          Dikirim: ${NS.utils.formatDateID(c.tanggal)} • ${NS.utils.formatTimeHHMM(c.createdAt)}
                        </div>
                        <div style="margin-top:6px;font-weight:600;">"${NS.utils.escapeHtml(c.pesan)}"</div>

                        ${replies.length > 0 ? replies.map((rep) => `
                          <div class="chat-reply-box">
                            <div style="font-size:var(--text-xs);font-weight:700;color:var(--color-primary);">
                              Balasan Petugas (${NS.utils.escapeHtml(rep.petugasNama || 'Petugas')}) • ${NS.utils.formatDateID(rep.tanggal)} ${NS.utils.formatTimeHHMM(rep.createdAt)}
                            </div>
                            <div style="margin-top:4px;">${NS.utils.escapeHtml(rep.isi)}</div>
                          </div>
                        `).join('') : `
                          <div style="font-size:var(--text-xs);color:var(--color-text-muted);margin-top:8px;">
                            Menunggu tanggapan resmi dari petugas kesehatan.
                          </div>
                        `}
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </div>
          </div>
        </div>
      `;

      container.querySelector('#form-konsultasi').onsubmit = async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const pesan = String(fd.get('pesan') || '').trim();
        if (!pesan) return;

        const nowIso = new Date().toISOString();
        const record = {
          id: NS.utils.uid('kns'),
          lansiaId: lid,
          lansiaNama: lansia?.nama || ctx.session.nama,
          kategori: String(fd.get('kategori') || 'Keluhan lainnya'),
          pesan,
          status: 'terkirim',
          perluTindakLanjut: false,
          balasanList: [],
          tanggal: NS.utils.todayISO(),
          createdAt: nowIso,
          updatedAt: nowIso
        };

        await NS.db.put('consultations', record);
        NS.ui.toast('Pesan konsultasi terkirim dan tersimpan untuk dibaca petugas.', 'success');
        draw();
      };
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.lansiaKonsultasi = { render, KATEGORI_KELUHAN, STATUS_META };
})();
