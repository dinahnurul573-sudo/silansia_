(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function render(container, ctx) {
    const draw = async () => {
      const jadwals = await NS.db.getAll('jadwal_posbindu');
      const sorted = [...jadwals].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Jadwal Posbindu Lansia</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Atur jadwal pelaksanaan Posbindu agar lansia mendapatkan pengingat otomatis di akun mereka.
              </p>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-secondary" id="btn-back-kehadiran">← Kembali ke Kehadiran Posyandu</button>
              <button type="button" class="btn btn-primary" id="btn-add-jadwal">+ Tambah Jadwal Posbindu</button>
            </div>
          </div>

          <div class="grid-2">
            ${sorted.length === 0 ? `<p style="color:var(--color-text-muted);">Belum ada jadwal Posbindu.</p>` : sorted.map((j) => `
              <div class="card stack-sm">
                <div class="row-between">
                  <span class="badge ${j.status === 'selesai' ? 'badge-hijau' : j.status === 'berlangsung' ? 'badge-kuning' : 'badge-info'}">
                    ${String(j.status || 'terjadwal').toUpperCase()}
                  </span>
                  <span style="font-weight:700;color:var(--color-primary);">${NS.utils.formatDateID(j.tanggal)}</span>
                </div>
                <h3 style="margin:4px 0;">${NS.utils.escapeHtml(j.judul)}</h3>
                <div style="font-size:0.9rem;color:var(--color-text-secondary);">
                  <div>⏰ Pukul ${NS.utils.escapeHtml(j.waktuMulai)} – ${NS.utils.escapeHtml(j.waktuSelesai)}</div>
                  <div>📍 ${NS.utils.escapeHtml(j.lokasi)}</div>
                  <div>👩‍⚕️ PJ: ${NS.utils.escapeHtml(j.petugasPj)}</div>
                </div>
                <div class="row-wrap">
                  ${(j.layanan || []).map((ly) => `<span class="badge badge-neutral">${NS.utils.escapeHtml(ly)}</span>`).join('')}
                </div>
                <div class="alert-box" style="font-size:0.85rem;">
                  <strong>Catatan Persiapan:</strong> ${NS.utils.escapeHtml(j.catatanPersiapan || '-')}
                </div>
                <div class="row-wrap" style="margin-top:4px;">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${j.id}">Edit</button>
                  ${j.status !== 'selesai' ? `<button type="button" class="btn btn-soft btn-sm" data-done-id="${j.id}">Tandai Selesai</button>` : ''}
                  <button type="button" class="btn btn-danger btn-sm" data-del-id="${j.id}">Hapus</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      const openJadwalModal = (existing = null) => {
        const j = existing || {
          id: NS.utils.uid('jdw'),
          judul: '',
          tanggal: NS.utils.addDaysISO(7),
          waktuMulai: '08:00',
          waktuSelesai: '11:30',
          lokasi: 'Balai RW 01',
          petugasPj: ctx.session.nama,
          layanan: ['Cek TTV & Berat Badan', 'Gula Darah', 'Kolesterol', 'Asam Urat'],
          catatanPersiapan: 'Membawa kartu identitas/buku lansia.',
          status: 'terjadwal'
        };

        NS.ui.openModal({
          title: existing ? 'Edit Jadwal Posbindu' : 'Tambah Jadwal Posbindu',
          bodyHtml: `
            <form id="form-jadwal" class="form-grid">
              <div class="form-group full">
                <label class="form-label">Nama Kegiatan *</label>
                <input class="form-input" name="judul" value="${NS.utils.escapeHtml(j.judul)}" placeholder="Posbindu Lansia Rutin..." required />
              </div>
              <div class="form-group">
                <label class="form-label">Tanggal *</label>
                <input class="form-input" name="tanggal" type="date" value="${NS.utils.escapeHtml(j.tanggal)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Status</label>
                <select class="form-select" name="status">
                  <option value="terjadwal" ${j.status === 'terjadwal' ? 'selected' : ''}>Terjadwal</option>
                  <option value="berlangsung" ${j.status === 'berlangsung' ? 'selected' : ''}>Berlangsung</option>
                  <option value="selesai" ${j.status === 'selesai' ? 'selected' : ''}>Selesai</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Jam Mulai</label>
                <input class="form-input" name="waktuMulai" type="time" value="${NS.utils.escapeHtml(j.waktuMulai)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Jam Selesai</label>
                <input class="form-input" name="waktuSelesai" type="time" value="${NS.utils.escapeHtml(j.waktuSelesai)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Lokasi *</label>
                <input class="form-input" name="lokasi" value="${NS.utils.escapeHtml(j.lokasi)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Petugas Penanggung Jawab</label>
                <input class="form-input" name="petugasPj" value="${NS.utils.escapeHtml(j.petugasPj)}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Jenis Layanan (pisahkan koma)</label>
                <input class="form-input" name="layanan" value="${NS.utils.escapeHtml((j.layanan || []).join(', '))}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Catatan Persiapan Peserta</label>
                <textarea class="form-textarea" name="catatanPersiapan">${NS.utils.escapeHtml(j.catatanPersiapan)}</textarea>
              </div>
              <div class="form-group full">
                <button type="submit" class="btn btn-primary">Simpan Jadwal</button>
              </div>
            </form>
          `,
          onMount: (bodyEl) => {
            bodyEl.querySelector('#form-jadwal').onsubmit = async (ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.target);
              const rec = {
                ...j,
                judul: String(fd.get('judul') || '').trim(),
                tanggal: String(fd.get('tanggal') || ''),
                status: String(fd.get('status') || 'terjadwal'),
                waktuMulai: String(fd.get('waktuMulai') || '08:00'),
                waktuSelesai: String(fd.get('waktuSelesai') || '11:30'),
                lokasi: String(fd.get('lokasi') || '').trim(),
                petugasPj: String(fd.get('petugasPj') || '').trim(),
                layanan: String(fd.get('layanan') || '').split(',').map((s) => s.trim()).filter(Boolean),
                catatanPersiapan: String(fd.get('catatanPersiapan') || '').trim()
              };
              await NS.db.put('jadwal_posbindu', rec);
              NS.ui.closeModal();
              NS.ui.toast('Jadwal Posbindu berhasil disimpan.', 'success');
              draw();
            };
          }
        });
      };

      container.querySelector('#btn-back-kehadiran').onclick = () => ctx.navigate('kehadiran');
      container.querySelector('#btn-add-jadwal').onclick = () => openJadwalModal(null);
      container.querySelectorAll('[data-edit-id]').forEach((b) => {
        b.onclick = () => {
          const item = jadwals.find((x) => x.id === b.getAttribute('data-edit-id'));
          if (item) openJadwalModal(item);
        };
      });
      container.querySelectorAll('[data-done-id]').forEach((b) => {
        b.onclick = async () => {
          const item = jadwals.find((x) => x.id === b.getAttribute('data-done-id'));
          if (!item) return;
          await NS.db.put('jadwal_posbindu', { ...item, status: 'selesai' });
          NS.ui.toast('Jadwal ditandai selesai.', 'success');
          draw();
        };
      });
      container.querySelectorAll('[data-del-id]').forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute('data-del-id');
          NS.ui.confirmDialog('Hapus Jadwal', 'Yakin ingin menghapus jadwal Posbindu ini?', async () => {
            await NS.db.remove('jadwal_posbindu', id);
            NS.ui.toast('Jadwal dihapus.', 'info');
            draw();
          });
        };
      });
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.petugasJadwal = { render };
})();
