(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const JENIS_LABEL = {
    edukasi: 'Edukasi & Pemantauan',
    home_visit: 'Kunjungan Rumah (Home Visit)',
    rujukan: 'Rujukan Puskesmas / FKTP',
    kontrol_ulang: 'Kontrol Ulang'
  };

  const STATUS_LABEL = {
    pending: 'Perlu Tindak Lanjut',
    proses: 'Dalam Pemantauan',
    selesai: 'Selesai / Terkendali'
  };

  async function render(container, ctx) {
    if (ctx && ctx.session) NS.auth.assertRole(ctx.session, 'petugas');
    let statusFilter = 'ALL';

    const draw = async () => {
      const [list, lansiaList] = await Promise.all([
        NS.db.getAll('tindak_lanjut'),
        NS.db.getAll('lansia_profiles')
      ]);
      const activeLansia = lansiaList.filter((l) => l.statusAktif !== false);
      const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));

      const filtered = [...list]
        .sort((a, b) => (a.targetTanggal || '').localeCompare(b.targetTanggal || ''))
        .filter((t) => statusFilter === 'ALL' || t.status === statusFilter);

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Tindak Lanjut &amp; Rujukan Lansia</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Pantau intervensi kunjungan rumah, edukasi khusus, dan rujukan Puskesmas.
              </p>
            </div>
            <button type="button" class="btn btn-primary" id="btn-add-tl">+ Buat Tindak Lanjut</button>
          </div>

          <div class="tab-bar">
            <button type="button" class="tab-btn ${statusFilter === 'ALL' ? 'active' : ''}" data-sf="ALL">Semua (${list.length})</button>
            <button type="button" class="tab-btn ${statusFilter === 'pending' ? 'active' : ''}" data-sf="pending">Perlu Tindak Lanjut (${list.filter((t) => t.status === 'pending').length})</button>
            <button type="button" class="tab-btn ${statusFilter === 'proses' ? 'active' : ''}" data-sf="proses">Dalam Pemantauan (${list.filter((t) => t.status === 'proses').length})</button>
            <button type="button" class="tab-btn ${statusFilter === 'selesai' ? 'active' : ''}" data-sf="selesai">Selesai (${list.filter((t) => t.status === 'selesai').length})</button>
          </div>

          <div class="stack-md">
            ${filtered.length === 0 ? `<div class="card"><p style="margin:0;color:var(--color-text-muted);">Tidak ada data tindak lanjut pada filter ini.</p></div>` : filtered.map((t) => {
              const l = lansiaMap[t.lansiaId] || {};
              const statusCls = t.status === 'selesai' ? 'hijau' : t.status === 'proses' ? 'kuning' : 'merah';
              return `
                <div class="card stack-sm">
                  <div class="row-between">
                    <div class="row-wrap">
                      ${NS.ui.statusBadge(statusCls, STATUS_LABEL[t.status] || t.status)}
                      <span class="badge badge-info">${JENIS_LABEL[t.jenis] || t.jenis}</span>
                      ${t.prioritas === 'tinggi' ? `<span class="badge badge-merah">Prioritas Tinggi</span>` : ''}
                    </div>
                    <span style="font-size:0.85rem;color:var(--color-text-muted);">Target: <strong>${NS.utils.formatDateID(t.targetTanggal)}</strong></span>
                  </div>
                  <div>
                    <h3 style="margin:4px 0;">${NS.utils.escapeHtml(l.nama || 'Lansia')} — ${NS.utils.escapeHtml(t.judul)}</h3>
                    <p style="margin:0;color:var(--color-text-secondary);">${NS.utils.escapeHtml(t.deskripsi)}</p>
                  </div>
                  ${(t.riwayatIntervensi && t.riwayatIntervensi.length > 0) ? `
                    <div class="alert-box" style="font-size:0.85rem;">
                      <strong>Log Intervensi:</strong>
                      <ul style="margin:4px 0 0;padding-left:18px;">
                        ${t.riwayatIntervensi.map((r) => `<li><strong>${NS.utils.formatDateID(r.tanggal)}:</strong> ${NS.utils.escapeHtml(r.catatan)}</li>`).join('')}
                      </ul>
                    </div>
                  ` : ''}
                  <div class="row-wrap">
                    <button type="button" class="btn btn-soft btn-sm" data-note-id="${t.id}">+ Catat Intervensi</button>
                    ${t.status === 'pending' ? `<button type="button" class="btn btn-secondary btn-sm" data-status-id="${t.id}" data-next="proses">Mulai Pemantauan</button>` : ''}
                    ${t.status !== 'selesai' ? `<button type="button" class="btn btn-primary btn-sm" data-status-id="${t.id}" data-next="selesai">Tandai Selesai</button>` : ''}
                    <button type="button" class="btn btn-danger btn-sm" data-del-id="${t.id}">Hapus</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      container.querySelectorAll('[data-sf]').forEach((b) => {
        b.onclick = () => {
          statusFilter = b.getAttribute('data-sf');
          draw();
        };
      });

      container.querySelector('#btn-add-tl').onclick = () => {
        if (activeLansia.length === 0) {
          NS.ui.toast('Tambahkan data lansia terlebih dahulu di menu Data Lansia.', 'warn');
          return;
        }
        NS.ui.openModal({
          title: 'Buat Agenda Tindak Lanjut',
          bodyHtml: `
            <form id="form-tl" class="form-grid">
              <div class="form-group full">
                <label class="form-label">Lansia *</label>
                <select class="form-select" name="lansiaId" required>
                  ${activeLansia.map((l) => `<option value="${l.id}">${NS.utils.escapeHtml(l.nama)} (${NS.utils.escapeHtml(l.posbindu)})</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Jenis Tindak Lanjut</label>
                <select class="form-select" name="jenis">
                  <option value="home_visit">Kunjungan Rumah (Home Visit)</option>
                  <option value="rujukan">Rujukan Puskesmas / FKTP</option>
                  <option value="edukasi">Edukasi &amp; Pemantauan</option>
                  <option value="kontrol_ulang">Kontrol Ulang</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Prioritas</label>
                <select class="form-select" name="prioritas">
                  <option value="tinggi">Tinggi</option>
                  <option value="sedang">Sedang</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Target Tanggal</label>
                <input class="form-input" name="targetTanggal" type="date" value="${NS.utils.addDaysISO(3)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Judul Tindakan *</label>
                <input class="form-input" name="judul" placeholder="Mis. Cek ulang tekanan darah..." required />
              </div>
              <div class="form-group full">
                <label class="form-label">Rincian Rencana Tindak Lanjut *</label>
                <textarea class="form-textarea" name="deskripsi" required></textarea>
              </div>
              <div class="form-group full">
                <button type="submit" class="btn btn-primary">Simpan Tindak Lanjut</button>
              </div>
            </form>
          `,
          onMount: (bodyEl) => {
            bodyEl.querySelector('#form-tl').onsubmit = async (ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.target);
              await NS.db.put('tindak_lanjut', {
                id: NS.utils.uid('tl'),
                lansiaId: String(fd.get('lansiaId')),
                pemeriksaanId: '',
                jenis: String(fd.get('jenis')),
                prioritas: String(fd.get('prioritas')),
                targetTanggal: String(fd.get('targetTanggal')),
                judul: String(fd.get('judul')).trim(),
                deskripsi: String(fd.get('deskripsi')).trim(),
                status: 'pending',
                petugasNama: ctx.session.nama,
                riwayatIntervensi: [],
                createdAt: new Date().toISOString()
              });
              NS.ui.closeModal();
              NS.ui.toast('Tindak lanjut baru ditambahkan.', 'success');
              draw();
            };
          }
        });
      };

      container.querySelectorAll('[data-note-id]').forEach((b) => {
        b.onclick = () => {
          const item = list.find((x) => x.id === b.getAttribute('data-note-id'));
          if (!item) return;
          NS.ui.openModal({
            title: `Catat Intervensi: ${item.judul}`,
            bodyHtml: `
              <form id="form-note" class="stack-md">
                <div class="form-group">
                  <label class="form-label">Catatan Intervensi / Hasil Kunjungan / Rujukan</label>
                  <textarea class="form-textarea" name="catatan" required placeholder="Mis. Keluarga sudah dihubungi, lansia kontrol ke Puskesmas besok pagi..."></textarea>
                </div>
                <button type="submit" class="btn btn-primary">Simpan Catatan</button>
              </form>
            `,
            onMount: (bodyEl) => {
              bodyEl.querySelector('#form-note').onsubmit = async (ev) => {
                ev.preventDefault();
                const catatan = String(new FormData(ev.target).get('catatan') || '').trim();
                const riwayat = [...(item.riwayatIntervensi || []), { tanggal: NS.utils.todayISO(), catatan }];
                const nextStatus = item.status === 'pending' ? 'proses' : item.status;
                await NS.db.put('tindak_lanjut', { ...item, riwayatIntervensi: riwayat, status: nextStatus });
                NS.ui.closeModal();
                NS.ui.toast('Catatan intervensi disimpan.', 'success');
                draw();
              };
            }
          });
        };
      });

      container.querySelectorAll('[data-status-id]').forEach((b) => {
        b.onclick = async () => {
          const item = list.find((x) => x.id === b.getAttribute('data-status-id'));
          const next = b.getAttribute('data-next');
          if (!item) return;
          await NS.db.put('tindak_lanjut', { ...item, status: next });
          NS.ui.toast(`Status diubah menjadi ${STATUS_LABEL[next]}.`, 'success');
          draw();
        };
      });

      container.querySelectorAll('[data-del-id]').forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute('data-del-id');
          NS.ui.confirmDialog('Hapus Tindak Lanjut', 'Yakin ingin menghapus catatan tindak lanjut ini?', async () => {
            await NS.db.remove('tindak_lanjut', id);
            NS.ui.toast('Tindak lanjut dihapus.', 'info');
            draw();
          });
        };
      });
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.petugasTindakLanjut = { render };
})();
