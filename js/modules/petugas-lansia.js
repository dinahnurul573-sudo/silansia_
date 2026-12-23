(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function render(container, ctx) {
    let searchTerm = '';

    const loadAndDraw = async () => {
      const [lansiaList, exams, tindakLanjut] = await Promise.all([
        NS.db.getAll('lansia_profiles'),
        NS.db.getAll('pemeriksaan'),
        NS.db.getAll('tindak_lanjut')
      ]);

      const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));
      const latestMap = {};
      [...exams]
        .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
        .forEach((ex) => {
          if (!latestMap[ex.lansiaId]) {
            latestMap[ex.lansiaId] = NS.clinical.normalizeExam(ex, lansiaMap[ex.lansiaId]?.jenisKelamin);
          }
        });

      const filtered = lansiaList
        .filter((l) => l.statusAktif !== false)
        .filter((l) => {
          if (searchTerm) {
            const q = searchTerm.toLowerCase();
            const hay = `${l.nama} ${l.tempatLahir || ''} ${l.alamat} ${(l.riwayatPenyakit || []).join(' ')} ${l.alergi || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Data Lansia Terdaftar</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Data peserta memuat Nama, Tempat &amp; Tanggal Lahir, Usia, Jenis Kelamin, Alamat, Hasil Pemeriksaan, Riwayat Penyakit, dan Alergi (tersinkronisasi antarpetugas).
              </p>
            </div>
            <button type="button" class="btn btn-primary" id="btn-add-lansia">+ Tambah Lansia Baru</button>
          </div>

          <div class="card">
            <div class="row-wrap" style="margin-bottom:16px;">
              <input type="search" class="form-input" id="search-lansia" placeholder="Cari nama, alamat, atau riwayat penyakit..." value="${NS.utils.escapeHtml(searchTerm)}" style="flex:1;min-width:220px;" />
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Nama Lengkap</th>
                    <th>TTL, Umur &amp; JK</th>
                    <th>Alamat</th>
                    <th>Hasil Pemeriksaan Terakhir</th>
                    <th>Riwayat Penyakit &amp; Alergi</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length === 0 ? `
                    <tr><td colspan="6" style="text-align:center;color:var(--color-text-muted);padding:24px;">Tidak ada data lansia yang cocok.</td></tr>
                  ` : filtered.map((l) => {
                    const usia = NS.utils.resolveAge(l);
                    const ttlTxt = NS.utils.formatTTL(l.tempatLahir, l.tanggalLahir);
                    const jkTxt = NS.utils.formatGender(l.jenisKelamin);
                    const latest = latestMap[l.id];
                    return `
                      <tr>
                        <td><strong>${NS.utils.escapeHtml(l.nama)}</strong></td>
                        <td>
                          <div><strong>${usia === '-' ? '-' : `${usia} Tahun`}</strong> (${NS.utils.escapeHtml(jkTxt)})</div>
                          <div style="font-size:0.78rem;color:var(--color-text-muted);">TTL: ${NS.utils.escapeHtml(ttlTxt)}</div>
                        </td>
                        <td>${NS.utils.escapeHtml(l.alamat || '-')}</td>
                        <td>
                          ${latest
                            ? `${NS.ui.statusBadge(latest.statusRisiko)}
                               <div style="font-size:0.78rem;color:var(--color-text-secondary);margin-top:4px;">
                                 TD ${NS.utils.formatBP(latest.ttv?.sistolik, latest.ttv?.diastolik, { withUnit: false })} • Gula ${NS.utils.formatExamVal(latest.lab?.gulaDarah)} • AU ${NS.utils.formatExamVal(latest.lab?.asamUrat)} • Kol ${NS.utils.formatExamVal(latest.lab?.kolesterol)}
                               </div>
                               <div style="font-size:0.74rem;color:var(--color-text-muted);">${NS.utils.formatDateID(latest.tanggal)}${latest.petugasNama ? ` • Oleh ${NS.utils.escapeHtml(latest.petugasNama)}` : ''}</div>`
                            : `<span class="badge badge-neutral">Belum Diperiksa</span>`}
                        </td>
                        <td>
                          <div>${NS.utils.escapeHtml((l.riwayatPenyakit || []).join(', ') || 'Tidak ada')}</div>
                          <div style="font-size:0.78rem;color:var(--color-text-muted);">Alergi: ${NS.utils.escapeHtml(l.alergi || 'Tidak ada')}</div>
                        </td>
                        <td>
                          <div class="row-wrap" style="gap:6px;">
                            <button type="button" class="btn btn-soft btn-sm" data-exam-id="${l.id}">Periksa</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${l.id}">Edit</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-pdf-id="${l.id}">PDF</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-xlsx-id="${l.id}">Excel</button>
                            <button type="button" class="btn btn-danger btn-sm" data-del-id="${l.id}">Hapus</button>
                          </div>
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

      const searchEl = container.querySelector('#search-lansia');
      searchEl.oninput = (e) => {
        searchTerm = e.target.value;
        loadAndDraw();
      };

      const openFormModal = (existing = null) => {
        const isEdit = Boolean(existing);
        const l = existing || {
          id: NS.utils.uid('lns'),
          nama: '',
          tempatLahir: '',
          usia: '',
          tanggalLahir: '',
          jenisKelamin: 'P',
          alamat: '',
          posbindu: ctx?.session?.puskesmas || 'Posbindu Melati 1',
          noHp: '',
          riwayatPenyakit: [],
          alergi: 'Tidak ada',
          statusAktif: true
        };

        const latestForUser = latestMap[l.id];
        const initUsia = NS.utils.resolveAge(l);

        NS.ui.openModal({
          title: isEdit ? `Edit Data Lansia: ${l.nama}` : 'Tambah Data Lansia Baru',
          bodyHtml: `
            <form id="form-lansia" class="form-grid">
              <div class="form-group full">
                <label class="form-label">Nama Lengkap *</label>
                <input class="form-input" name="nama" value="${NS.utils.escapeHtml(l.nama)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Tempat Lahir</label>
                <input class="form-input" name="tempatLahir" value="${NS.utils.escapeHtml(l.tempatLahir || '')}" placeholder="Contoh: Tangerang" />
              </div>
              <div class="form-group">
                <label class="form-label">Tanggal Lahir *</label>
                <input class="form-input" name="tanggalLahir" type="date" value="${NS.utils.escapeHtml(l.tanggalLahir)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Usia (Otomatis dari Tgl Lahir)</label>
                <input class="form-input" name="usia" type="number" min="45" max="120" value="${initUsia === '-' ? '' : initUsia}" placeholder="Otomatis terhitung" />
              </div>
              <div class="form-group">
                <label class="form-label">Jenis Kelamin *</label>
                <select class="form-select" name="jenisKelamin">
                  <option value="P" ${l.jenisKelamin !== 'L' ? 'selected' : ''}>Perempuan</option>
                  <option value="L" ${l.jenisKelamin === 'L' ? 'selected' : ''}>Laki-laki</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Posbindu / Wilayah</label>
                <input class="form-input" name="posbindu" value="${NS.utils.escapeHtml(l.posbindu || 'Posbindu Melati 1')}" />
              </div>
              <div class="form-group full">
                <label class="form-label">Alamat Lengkap *</label>
                <input class="form-input" name="alamat" value="${NS.utils.escapeHtml(l.alamat)}" required />
              </div>
              <div class="form-group">
                <label class="form-label">No. HP / WhatsApp</label>
                <input class="form-input" name="noHp" type="tel" value="${NS.utils.escapeHtml(l.noHp || '')}" placeholder="Contoh: 0812xxxxxxxx" />
              </div>
              <div class="form-group">
                <label class="form-label">Alergi</label>
                <input class="form-input" name="alergi" value="${NS.utils.escapeHtml(l.alergi || 'Tidak ada')}" placeholder="Contoh: Tidak ada / Obat Sulfa" />
              </div>
              <div class="form-group full">
                <label class="form-label">Riwayat Penyakit (pisahkan koma)</label>
                <input class="form-input" name="riwayatPenyakit" value="${NS.utils.escapeHtml((l.riwayatPenyakit || []).join(', '))}" placeholder="Hipertensi, Diabetes" />
              </div>
              ${isEdit ? `
                <div class="form-group full">
                  <div class="alert-box info">
                    <strong>Hasil Pemeriksaan Terakhir:</strong>
                    ${latestForUser
                      ? `${NS.utils.formatDateID(latestForUser.tanggal)} — TD ${NS.utils.formatBP(latestForUser.ttv?.sistolik, latestForUser.ttv?.diastolik)}, Gula ${NS.utils.formatExamVal(latestForUser.lab?.gulaDarah, 'mg/dL')}, Asam Urat ${NS.utils.formatExamVal(latestForUser.lab?.asamUrat, 'mg/dL')}, Kolesterol ${NS.utils.formatExamVal(latestForUser.lab?.kolesterol, 'mg/dL')} (${latestForUser.klasifikasi?.overallLabel || latestForUser.statusRisiko}).`
                      : 'Belum ada hasil pemeriksaan.'}
                  </div>
                </div>
              ` : ''}
              <div class="form-group full" style="margin-top:6px;">
                <button type="submit" class="btn btn-primary">Simpan Data Lansia</button>
              </div>
            </form>
          `,
          onMount: (bodyEl) => {
            const form = bodyEl.querySelector('#form-lansia');
            const dobInput = form.querySelector('[name="tanggalLahir"]');
            const usiaInput = form.querySelector('[name="usia"]');
            dobInput.onchange = () => {
              if (dobInput.value) {
                usiaInput.value = NS.utils.calcAge(dobInput.value);
              }
            };

            form.onsubmit = async (ev) => {
              ev.preventDefault();
              const fd = new FormData(form);
              const cleanNama = String(fd.get('nama') || '').trim();
              const cleanTempatLahir = String(fd.get('tempatLahir') || '').trim();
              const dob = String(fd.get('tanggalLahir') || '').trim().slice(0, 10);
              const rawUsia = Number(fd.get('usia'));
              const computedUsia = (Number.isFinite(rawUsia) && rawUsia > 0)
                ? rawUsia
                : (dob ? NS.utils.calcAge(dob) : null);

              if (NS.sync && typeof NS.sync.isCloudConfigured === 'function' && NS.sync.isCloudConfigured()) {
                await NS.sync.pullNow({ silent: true });
              }

              const latestProfiles = await NS.db.getAll('lansia_profiles');
              const normNew = NS.utils.normalizeText(cleanNama);
              const dup = latestProfiles.find((p) => {
                if (p.statusAktif === false || p.id === l.id) return false;
                const pNorm = NS.utils.normalizeText(p.nama);
                const pDob = String(p.tanggalLahir || '').trim().slice(0, 10);
                return pNorm === normNew && pDob === dob;
              });

              if (dup) {
                NS.ui.toast(`Data "${dup.nama}" (${NS.utils.formatDateID(dup.tanggalLahir)}) sudah terdaftar di database bersama. Membuka data yang sudah ada untuk mencegah duplikasi.`, 'warn');
                NS.ui.closeModal();
                openFormModal(dup);
                return;
              }

              const nowIso = new Date().toISOString();
              const record = {
                ...l,
                nama: cleanNama,
                tempatLahir: cleanTempatLahir,
                usia: computedUsia,
                tanggalLahir: dob,
                jenisKelamin: fd.get('jenisKelamin') === 'L' ? 'L' : 'P',
                posbindu: String(fd.get('posbindu') || 'Posbindu Melati 1').trim(),
                noHp: String(fd.get('noHp') || '').trim(),
                alamat: String(fd.get('alamat') || '').trim(),
                riwayatPenyakit: String(fd.get('riwayatPenyakit') || '')
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                alergi: String(fd.get('alergi') || 'Tidak ada').trim(),
                statusAktif: true,
                createdBy: l.createdBy || ctx?.session?.nama || 'Petugas',
                updatedBy: ctx?.session?.nama || 'Petugas',
                createdAt: l.createdAt || nowIso,
                updatedAt: nowIso
              };
              delete record.nik;
              await NS.db.put('lansia_profiles', record);
              NS.ui.closeModal();
              NS.ui.toast(`Data ${record.nama} berhasil disimpan & disinkronkan.`, 'success');
              loadAndDraw();
            };
          }
        });
      };

      container.querySelector('#btn-add-lansia').onclick = () => openFormModal(null);

      container.querySelectorAll('[data-edit-id]').forEach((btn) => {
        btn.onclick = () => {
          const item = lansiaList.find((x) => x.id === btn.getAttribute('data-edit-id'));
          if (item) openFormModal(item);
        };
      });

      container.querySelectorAll('[data-exam-id]').forEach((btn) => {
        btn.onclick = () => {
          ctx.navigate('pemeriksaan', { preselectLansiaId: btn.getAttribute('data-exam-id') });
        };
      });

      container.querySelectorAll('[data-pdf-id]').forEach((btn) => {
        btn.onclick = () => {
          const lid = btn.getAttribute('data-pdf-id');
          const l = lansiaList.find((x) => x.id === lid);
          if (!l) return;
          NS.exportPdf.downloadIndividuPdf(
            l,
            exams.filter((e) => e.lansiaId === lid),
            tindakLanjut.filter((t) => t.lansiaId === lid)
          );
          NS.ui.toast(`Kartu PDF ${l.nama} diunduh.`, 'success');
        };
      });

      container.querySelectorAll('[data-xlsx-id]').forEach((btn) => {
        btn.onclick = () => {
          const lid = btn.getAttribute('data-xlsx-id');
          const l = lansiaList.find((x) => x.id === lid);
          if (!l) return;
          NS.exportExcel.downloadIndividuExcel(
            l,
            exams.filter((e) => e.lansiaId === lid),
            tindakLanjut.filter((t) => t.lansiaId === lid)
          );
          NS.ui.toast(`File Excel riwayat ${l.nama} diunduh.`, 'success');
        };
      });

      container.querySelectorAll('[data-del-id]').forEach((btn) => {
        btn.onclick = () => {
          const lid = btn.getAttribute('data-del-id');
          const l = lansiaList.find((x) => x.id === lid);
          if (!l) return;
          NS.ui.confirmDialog('Hapus Data Lansia', `Yakin ingin menghapus data ${l.nama}?`, async () => {
            await NS.db.remove('lansia_profiles', lid);
            if (NS.auth.removeFromLoginHistory) NS.auth.removeFromLoginHistory('lansia', lid);
            NS.ui.toast(`Data ${l.nama} dihapus.`, 'info');
            loadAndDraw();
          });
        };
      });
    };

    await loadAndDraw();
  }

  NS.views = NS.views || {};
  NS.views.petugasLansia = { render };
})();