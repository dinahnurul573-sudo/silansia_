(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const STATUS_META = {
    terkirim: { badge: 'merah', label: 'Terkirim (Baru)' },
    ditindaklanjuti: { badge: 'kuning', label: 'Sedang Ditindaklanjuti' },
    selesai: { badge: 'hijau', label: 'Selesai' }
  };

  async function render(container, ctx) {
    NS.auth.assertRole(ctx.session, 'petugas');

    let statusFilter = 'ALL';

    const draw = async () => {
      const [consults, lansiaList, petugasUser] = await Promise.all([
        NS.db.getAll('consultations'),
        NS.db.getAll('lansia_profiles'),
        NS.db.getById('users_petugas', ctx.session.userId)
      ]);

      const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));
      const sorted = [...consults]
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .filter((c) => statusFilter === 'ALL' || c.status === statusFilter);

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Pesan dan Konsultasi Lansia</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Baca keluhan yang dikirim lansia, berikan tanggapan resmi, dan perbarui status tindak lanjut.
              </p>
            </div>
          </div>

          <div class="card stack-sm">
            <form id="form-ptg-contact" class="row-between" style="flex-wrap:wrap;gap:12px;">
              <div style="flex:1;min-width:240px;">
                <label class="form-label" for="ptg-nohp-inp">Nomor HP / WhatsApp Petugas (Ditampilkan ke Akun Lansia)</label>
                <input class="form-input" id="ptg-nohp-inp" type="tel" value="${NS.utils.escapeHtml(petugasUser?.noHp || ctx.session.noHp || '')}" placeholder="Contoh: 0812xxxxxxxx" />
              </div>
              <div style="align-self:end;">
                <button type="submit" class="btn btn-soft">Simpan Nomor Kontak Petugas</button>
              </div>
            </form>
            <div style="font-size:0.8rem;color:var(--color-text-muted);">
              Nomor ini dipakai oleh tombol WhatsApp dan Telepon pada menu Konsultasi Kesehatan di akun lansia.
            </div>
          </div>

          <div class="tab-bar">
            <button type="button" class="tab-btn ${statusFilter === 'ALL' ? 'active' : ''}" data-kf="ALL">Semua (${consults.length})</button>
            <button type="button" class="tab-btn ${statusFilter === 'terkirim' ? 'active' : ''}" data-kf="terkirim">Terkirim / Baru (${consults.filter((c) => c.status === 'terkirim').length})</button>
            <button type="button" class="tab-btn ${statusFilter === 'ditindaklanjuti' ? 'active' : ''}" data-kf="ditindaklanjuti">Sedang Ditindaklanjuti (${consults.filter((c) => c.status === 'ditindaklanjuti').length})</button>
            <button type="button" class="tab-btn ${statusFilter === 'selesai' ? 'active' : ''}" data-kf="selesai">Selesai (${consults.filter((c) => c.status === 'selesai').length})</button>
          </div>

          <div class="stack-md">
            ${sorted.length === 0 ? `
              <div class="card"><p style="margin:0;color:var(--color-text-muted);">Belum ada pesan konsultasi pada filter ini.</p></div>
            ` : sorted.map((c) => {
              const l = lansiaMap[c.lansiaId] || {};
              const st = STATUS_META[c.status] || STATUS_META.terkirim;
              const replies = Array.isArray(c.balasanList) ? c.balasanList : [];
              const waBack = NS.utils.formatWhatsAppUrl(l.noHp, `Halo ${l.nama || c.lansiaNama}, menindaklanjuti konsultasi Anda di SILANSIA...`);
              return `
                <div class="card stack-sm" style="border-left:5px solid ${c.perluTindakLanjut ? 'var(--color-merah)' : 'var(--color-primary)'};">
                  <div class="row-between">
                    <div>
                      <strong style="font-size:1.08rem;">${NS.utils.escapeHtml(l.nama || c.lansiaNama || 'Lansia')}</strong>
                      <span style="font-size:0.84rem;color:var(--color-text-muted);margin-left:8px;">
                        ${l.usia ? `${l.usia} th` : ''} • ${NS.utils.escapeHtml(l.alamat || '-')}
                      </span>
                    </div>
                    <div class="row-wrap" style="gap:6px;">
                      ${c.perluTindakLanjut ? `<span class="badge badge-merah">Perlu Tindak Lanjut</span>` : ''}
                      <span class="badge badge-info">${NS.utils.escapeHtml(c.kategori)}</span>
                      <span class="badge badge-${st.badge}">${NS.utils.escapeHtml(st.label)}</span>
                    </div>
                  </div>

                  <div style="font-size:0.82rem;color:var(--color-text-muted);">
                    Diterima: ${NS.utils.formatDateID(c.tanggal)} pukul ${NS.utils.formatTimeHHMM(c.createdAt)}
                  </div>

                  <div class="alert-box" style="font-size:0.95rem;">
                    "${NS.utils.escapeHtml(c.pesan)}"
                  </div>

                  ${replies.length > 0 ? `
                    <div class="stack-sm">
                      ${replies.map((rep) => `
                        <div class="chat-reply-box">
                          <div style="font-size:0.8rem;font-weight:700;color:var(--color-primary);">
                            Tanggapan ${NS.utils.escapeHtml(rep.petugasNama || 'Petugas')} • ${NS.utils.formatDateID(rep.tanggal)} ${NS.utils.formatTimeHHMM(rep.createdAt)}
                          </div>
                          <div>${NS.utils.escapeHtml(rep.isi)}</div>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}

                  <div class="row-wrap" style="padding-top:4px;">
                    <button type="button" class="btn btn-primary btn-sm" data-pk-reply="${c.id}">Tanggapi &amp; Ubah Status</button>
                    <button type="button" class="btn btn-soft btn-sm" data-pk-flag="${c.id}">
                      ${c.perluTindakLanjut ? 'Hapus Tanda Tindak Lanjut' : 'Tandai Perlu Tindak Lanjut'}
                    </button>
                    ${waBack ? `<a href="${waBack}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">Hubungi via WhatsApp</a>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      container.querySelector('#form-ptg-contact').onsubmit = async (ev) => {
        ev.preventDefault();
        const noHp = container.querySelector('#ptg-nohp-inp').value;
        await NS.auth.updatePetugasContact(ctx.session.userId, { noHp });
        NS.ui.toast('Nomor kontak petugas disimpan untuk halaman konsultasi lansia.', 'success');
        draw();
      };

      container.querySelectorAll('[data-kf]').forEach((b) => {
        b.onclick = () => {
          statusFilter = b.getAttribute('data-kf');
          draw();
        };
      });

      container.querySelectorAll('[data-pk-flag]').forEach((b) => {
        b.onclick = async () => {
          const item = consults.find((x) => x.id === b.getAttribute('data-pk-flag'));
          if (!item) return;
          await NS.db.put('consultations', { ...item, perluTindakLanjut: !item.perluTindakLanjut });
          draw();
        };
      });

      container.querySelectorAll('[data-pk-reply]').forEach((b) => {
        b.onclick = () => {
          const item = consults.find((x) => x.id === b.getAttribute('data-pk-reply'));
          if (!item) return;
          const person = lansiaMap[item.lansiaId] || {};
          NS.ui.openModal({
            title: `Tanggapi Konsultasi: ${person.nama || item.lansiaNama}`,
            bodyHtml: `
              <form id="form-pk-reply" class="stack-md">
                <div class="alert-box info">
                  <strong>Keluhan (${NS.utils.escapeHtml(item.kategori)}):</strong><br>
                  "${NS.utils.escapeHtml(item.pesan)}"
                </div>
                <div class="form-group">
                  <label class="form-label">Status Konsultasi</label>
                  <select class="form-select" name="status">
                    <option value="terkirim" ${item.status === 'terkirim' ? 'selected' : ''}>Terkirim</option>
                    <option value="ditindaklanjuti" ${item.status === 'ditindaklanjuti' || item.status === 'terkirim' ? 'selected' : ''}>Sedang Ditindaklanjuti</option>
                    <option value="selesai" ${item.status === 'selesai' ? 'selected' : ''}>Selesai</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Tanggapan / Arahan Kesehatan *</label>
                  <textarea class="form-textarea" name="isi" required placeholder="Tuliskan arahan kesehatan yang jelas dan mudah dipahami lansia..."></textarea>
                </div>
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                  <input type="checkbox" name="perluTindakLanjut" ${item.perluTindakLanjut ? 'checked' : ''} />
                  <span style="font-size:0.9rem;">Tandai keluhan ini membutuhkan tindak lanjut lanjutan</span>
                </label>
                <button type="submit" class="btn btn-primary btn-lg">Kirim Balasan ke Akun Lansia</button>
              </form>
            `,
            onMount: (bodyEl) => {
              bodyEl.querySelector('#form-pk-reply').onsubmit = async (ev) => {
                ev.preventDefault();
                const fd = new FormData(ev.target);
                const isi = String(fd.get('isi') || '').trim();
                const status = String(fd.get('status') || 'ditindaklanjuti');
                const needTl = fd.get('perluTindakLanjut') === 'on';
                const nowIso = new Date().toISOString();

                const nextReplies = [
                  ...(item.balasanList || []),
                  {
                    id: NS.utils.uid('rep'),
                    petugasId: ctx.session.userId,
                    petugasNama: ctx.session.nama,
                    isi,
                    tanggal: NS.utils.todayISO(),
                    createdAt: nowIso
                  }
                ];

                await NS.db.put('consultations', {
                  ...item,
                  status,
                  perluTindakLanjut: needTl,
                  balasanList: nextReplies,
                  updatedAt: nowIso
                });
                NS.ui.closeModal();
                NS.ui.toast('Tanggapan berhasil disimpan dan dikirim ke akun lansia!', 'success');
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
  NS.views.petugasKonsultasi = { render };
})();
