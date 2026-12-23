(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const ANIM_PRESETS = [
    { key: 'ht_periksa', label: 'Cek Tensi & Minum Obat Rutin' },
    { key: 'ht_garam', label: 'Kurangi Garam & Makanan Asin' },
    { key: 'ht_buah', label: 'Perbanyak Buah & Sayur Segar' },
    { key: 'ht_tenang', label: 'Duduk Tenang & Tidur Cukup' },
    { key: 'gizi_sayur_buah', label: 'Isi Piringku: Sayur & Buah' },
    { key: 'gizi_karbo', label: 'Isi Piringku: Nasi Merah / Ubi' },
    { key: 'gizi_lauk', label: 'Isi Piringku: Ikan, Tahu, Tempe' },
    { key: 'gizi_air', label: 'Minum Air Putih 6–8 Gelas' },
    { key: 'senam_napas', label: 'Latihan Napas Tenang' },
    { key: 'senam_jalan', label: 'Aktivitas Jalan Santai' },
    { key: 'aman_mandi', label: 'Keamanan: Kamar Mandi Anti-Licin' },
    { key: 'aman_lampu', label: 'Keamanan: Lampu Terang Malam Hari' },
    { key: 'aman_lantai', label: 'Keamanan: Lantai Rapi Tanpa Kabel' },
    { key: 'aman_berdiri', label: 'Keamanan: Bangun Pelan & Sandal Kesat' }
  ];

  async function openEditorModal({ existing = null, session = {}, onSaved } = {}) {
    const lansiaList = (await NS.db.getAll('lansia_profiles')).filter((l) => l.statusAktif !== false);
    const isEdit = Boolean(existing);
    const current = existing || {
      id: NS.utils.uid('edu'),
      tipe: 'video',
      judul: '',
      kategori: 'Penyuluhan & Hasil Edukasi',
      durasi: '01:00',
      deskripsi: '',
      hasilEdukasi: '',
      targetLansiaId: 'all',
      sumber: 'animasi',
      urlOrPreset: '',
      tanggalEdukasi: NS.utils.todayISO(),
      petugasNama: session.nama || 'Petugas Posbindu'
    };

    const initialSumber = current.sumber === 'upload'
      ? 'upload'
      : current.sumber === 'url'
        ? 'url'
        : 'animasi';

    const firstStep = (Array.isArray(current.langkahDetail) && current.langkahDetail[0]) || {};

    let pickedSumber = initialSumber;
    let recordedAudioBlob = firstStep.audioBlob || null;
    let recordedAudioDur = firstStep.audioDur || 15;
    let uploadedVideoBlob = current.videoBlob || null;
    let isRecording = false;
    let mediaRecorder = null;
    let audioChunks = [];
    let audioPreviewUrl = recordedAudioBlob instanceof Blob ? URL.createObjectURL(recordedAudioBlob) : null;

    const cleanupUrls = () => {
      if (audioPreviewUrl) {
        try { URL.revokeObjectURL(audioPreviewUrl); } catch (_e) {}
        audioPreviewUrl = null;
      }
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try { mediaRecorder.stop(); } catch (_e) {}
      }
    };

    NS.ui.openModal({
      title: isEdit ? `Edit Video & Hasil Edukasi` : 'Tambah Video & Hasil Edukasi untuk Lansia',
      bodyHtml: `
        <form id="form-ptg-edukasi" class="stack-md">
          <div class="alert-box info">
            Video dan catatan hasil edukasi yang disimpan di sini akan <strong>langsung terlihat di akun Lansia</strong> (pada menu <em>Video &amp; Senam</em> serta <em>Beranda</em>).
          </div>

          <div class="form-grid">
            <div class="form-group full">
              <label class="form-label">Judul Video / Materi Edukasi *</label>
              <input class="form-input" name="judul" value="${NS.utils.escapeHtml(current.judul)}" placeholder="Contoh: Cara Minum Obat Darah Tinggi &amp; Kurangi Garam" required />
            </div>

            <div class="form-group">
              <label class="form-label">Kategori Edukasi *</label>
              <select class="form-select" name="kategori">
                ${(NS.seed?.EDU_CATEGORIES || [
                  'Pola makan sehat bagi lansia',
                  'Aktivitas fisik dan olahraga ringan',
                  'Kepatuhan minum obat',
                  'Pencegahan penyakit dan menjaga kesehatan',
                  'Pengelolaan stres dan kesehatan mental',
                  'Mengenali gejala dan perubahan kondisi kesehatan',
                  'Pengendalian hipertensi',
                  'Pemeriksaan kesehatan rutin',
                  'Perawatan diri lansia'
                ]).map((k) => `<option value="${NS.utils.escapeHtml(k)}" ${current.kategori === k ? 'selected' : ''}>${NS.utils.escapeHtml(k)}</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Ditujukan Untuk Akun Lansia *</label>
              <select class="form-select" name="targetLansiaId">
                <option value="all" ${(current.targetLansiaId || 'all') === 'all' ? 'selected' : ''}>Semua Lansia Terdaftar</option>
                ${lansiaList.map((l) => `
                  <option value="${l.id}" ${current.targetLansiaId === l.id ? 'selected' : ''}>
                    ${NS.utils.escapeHtml(l.nama)} (${NS.utils.escapeHtml(l.posbindu || '-')})
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="form-group full">
              <label class="form-label">Hasil Edukasi / Pesan Petugas untuk Lansia *</label>
              <textarea class="form-textarea" name="hasilEdukasi" required placeholder="Tulis hasil penyuluhan atau pesan yang mudah dipahami lansia. Contoh: Ibu Siti sudah paham cara memilih lauk rendah garam dan dianjurkan mengikuti senam duduk setiap pagi.">${NS.utils.escapeHtml(current.hasilEdukasi || current.deskripsi || '')}</textarea>
            </div>
          </div>

          <div class="stack-sm" style="border-top:1px solid var(--color-border);padding-top:12px;">
            <label class="form-label">Pilih Jenis Video Edukasi:</label>
            <div class="tab-bar" style="width:100%;">
              <button type="button" class="tab-btn ${pickedSumber === 'animasi' ? 'active' : ''}" data-src-tab="animasi" style="flex:1;">🎨 Animasi + Suara Petugas</button>
              <button type="button" class="tab-btn ${pickedSumber === 'upload' ? 'active' : ''}" data-src-tab="upload" style="flex:1;">📁 Unggah Video MP4</button>
              <button type="button" class="tab-btn ${pickedSumber === 'url' ? 'active' : ''}" data-src-tab="url" style="flex:1;">🔗 Tautan YouTube / Link</button>
            </div>

            <!-- Panel Animasi + Suara Manusia -->
            <div id="panel-src-animasi" class="stack-sm ${pickedSumber === 'animasi' ? '' : 'hidden'}" style="background:var(--color-surface-muted);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--color-border);">
              <div class="form-grid">
                <div class="form-group">
                  <label class="form-label">Pilih Gambar Gerak Animasi</label>
                  <select class="form-select" name="animKey">
                    ${ANIM_PRESETS.map((p) => `<option value="${p.key}" ${firstStep.animKey === p.key ? 'selected' : ''}>${p.label}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Judul Langkah di Layar</label>
                  <input class="form-input" name="judulLangkah" value="${NS.utils.escapeHtml(firstStep.judulLangkah || 'Panduan dari Petugas')}" placeholder="Mis. Ikuti Anjuran Hari Ini" />
                </div>
                <div class="form-group full">
                  <label class="form-label">Teks Penjelasan di Layar Video</label>
                  <textarea class="form-textarea" name="layarTeks" placeholder="Tuliskan kalimat singkat dan jelas untuk dibaca lansia di layar...">${NS.utils.escapeHtml(firstStep.layarTeks || '')}</textarea>
                </div>
              </div>

              <div class="voice-note-box stack-sm">
                <strong>🎙️ Suara Petugas Asli (Bahasa Indonesia, Tidak Terlihat AI)</strong>
                <p style="margin:0;font-size:var(--text-xs);color:var(--color-text-secondary);">
                  Rekam langsung suara Anda dengan mikrofon atau unggah rekaman suara MP3/WAV agar lansia mendengar suara asli petugas.
                </p>
                <div class="row-wrap">
                  <button type="button" class="btn btn-primary btn-sm" id="btn-edu-rec-start">🎙️ Rekam Suara Petugas</button>
                  <button type="button" class="btn btn-danger btn-sm hidden" id="btn-edu-rec-stop"><span class="rec-pulse"></span> Hentikan Rekaman</button>
                  <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                    📂 Unggah File Suara (MP3/WAV)
                    <input type="file" id="inp-edu-audio" accept="audio/*" style="display:none;" />
                  </label>
                </div>
                <div id="edu-audio-preview-wrap" class="${audioPreviewUrl ? '' : 'hidden'}">
                  <div style="font-size:var(--text-xs);font-weight:700;color:var(--color-hijau);margin-bottom:4px;">✅ Suara petugas siap diputar di akun lansia:</div>
                  <audio id="edu-audio-preview" controls src="${audioPreviewUrl || ''}" style="width:100%;"></audio>
                </div>
              </div>
            </div>

            <!-- Panel Unggah Video -->
            <div id="panel-src-upload" class="stack-sm ${pickedSumber === 'upload' ? '' : 'hidden'}" style="background:var(--color-surface-muted);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--color-border);">
              <label class="form-label">Pilih File Video dari Perangkat (MP4 / WebM)</label>
              <input type="file" class="form-input" id="inp-edu-video" accept="video/*" />
              <div id="edu-video-status" class="form-hint">
                ${uploadedVideoBlob ? '✅ File video sudah tersimpan di materi ini.' : 'Belum ada file video dipilih.'}
              </div>
            </div>

            <!-- Panel Tautan URL -->
            <div id="panel-src-url" class="stack-sm ${pickedSumber === 'url' ? '' : 'hidden'}" style="background:var(--color-surface-muted);padding:14px;border-radius:var(--radius-sm);border:1px solid var(--color-border);">
              <label class="form-label">Tautan YouTube atau Link MP4</label>
              <input class="form-input" name="urlOrPreset" value="${initialSumber === 'url' ? NS.utils.escapeHtml(current.urlOrPreset) : ''}" placeholder="https://www.youtube.com/watch?v=..." />
            </div>
          </div>

          <div class="row-between" style="padding-top:8px;">
            <span class="form-hint">Tanggal Edukasi: ${NS.utils.formatDateID(current.tanggalEdukasi || NS.utils.todayISO())}</span>
            <button type="submit" class="btn btn-primary btn-lg">Simpan &amp; Kirim ke Akun Lansia</button>
          </div>
        </form>
      `,
      onMount: (bodyEl) => {
        const form = bodyEl.querySelector('#form-ptg-edukasi');
        const panels = {
          animasi: bodyEl.querySelector('#panel-src-animasi'),
          upload: bodyEl.querySelector('#panel-src-upload'),
          url: bodyEl.querySelector('#panel-src-url')
        };

        bodyEl.querySelectorAll('[data-src-tab]').forEach((btn) => {
          btn.onclick = () => {
            pickedSumber = btn.getAttribute('data-src-tab');
            bodyEl.querySelectorAll('[data-src-tab]').forEach((b) => b.classList.toggle('active', b === btn));
            Object.entries(panels).forEach(([k, el]) => {
              el.classList.toggle('hidden', k !== pickedSumber);
            });
          };
        });

        const recStartBtn = bodyEl.querySelector('#btn-edu-rec-start');
        const recStopBtn = bodyEl.querySelector('#btn-edu-rec-stop');
        const previewWrap = bodyEl.querySelector('#edu-audio-preview-wrap');
        const previewEl = bodyEl.querySelector('#edu-audio-preview');

        const setAudioBlob = (blob) => {
          recordedAudioBlob = blob;
          if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
          audioPreviewUrl = URL.createObjectURL(blob);
          previewEl.src = audioPreviewUrl;
          previewEl.onloadedmetadata = () => {
            if (Number.isFinite(previewEl.duration) && previewEl.duration > 0) {
              recordedAudioDur = Number(previewEl.duration.toFixed(2));
            }
          };
          previewWrap.classList.remove('hidden');
        };

        recStartBtn.onclick = async () => {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
            NS.ui.toast('Perangkat ini belum mendukung rekam mikrofon. Silakan unggah file audio MP3/WAV.', 'warn');
            return;
          }
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioChunks = [];
            mediaRecorder = new MediaRecorder(stream);
            mediaRecorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
            };
            mediaRecorder.onstop = () => {
              stream.getTracks().forEach((t) => t.stop());
              const blob = new Blob(audioChunks, { type: 'audio/webm' });
              setAudioBlob(blob);
              isRecording = false;
              recStartBtn.classList.remove('hidden');
              recStopBtn.classList.add('hidden');
              NS.ui.toast('Rekaman suara petugas siap digunakan!', 'success');
            };
            mediaRecorder.start();
            isRecording = true;
            recStartBtn.classList.add('hidden');
            recStopBtn.classList.remove('hidden');
          } catch (_err) {
            NS.ui.toast('Izin mikrofon belum diaktifkan di browser.', 'warn');
          }
        };

        recStopBtn.onclick = () => {
          if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
          }
        };

        bodyEl.querySelector('#inp-edu-audio').onchange = (ev) => {
          const f = ev.target.files[0];
          if (!f) return;
          setAudioBlob(f);
          NS.ui.toast(`File suara "${f.name}" dipilih.`, 'success');
        };

        bodyEl.querySelector('#inp-edu-video').onchange = (ev) => {
          const f = ev.target.files[0];
          if (!f) return;
          uploadedVideoBlob = f;
          bodyEl.querySelector('#edu-video-status').textContent = `✅ Video dipilih: ${f.name} (${Math.round(f.size / 1024)} KB)`;
        };

        form.onsubmit = async (ev) => {
          ev.preventDefault();
          if (isRecording) {
            NS.ui.toast('Hentikan rekaman suara terlebih dahulu sebelum menyimpan.', 'warn');
            return;
          }
          const fd = new FormData(form);
          const judul = String(fd.get('judul') || '').trim();
          const kategori = String(fd.get('kategori') || 'Penyuluhan & Hasil Edukasi').trim();
          const targetLansiaId = String(fd.get('targetLansiaId') || 'all');
          const hasilEdukasi = String(fd.get('hasilEdukasi') || '').trim();

          const record = {
            id: current.id,
            tipe: 'video',
            judul,
            kategori,
            durasi: current.durasi || '01:00',
            deskripsi: hasilEdukasi,
            hasilEdukasi,
            targetLansiaId,
            tanggalEdukasi: current.tanggalEdukasi || NS.utils.todayISO(),
            petugasNama: session.nama || current.petugasNama || 'Petugas Posbindu',
            createdAt: current.createdAt || new Date().toISOString()
          };

          if (pickedSumber === 'url') {
            const link = String(fd.get('urlOrPreset') || '').trim();
            if (!link) {
              NS.ui.toast('Masukkan tautan video YouTube atau MP4.', 'warn');
              return;
            }
            record.sumber = 'url';
            record.urlOrPreset = link;
            record.durasi = 'Video Tautan';
            record.panduanTeks = [hasilEdukasi];
            if (isEdit && (current.sumber === 'builtin' || current.isBuiltin)) {
              record.editedByPetugas = true;
              if (current.isBuiltin) record.isBuiltin = true;
            }
          } else if (pickedSumber === 'upload') {
            if (!uploadedVideoBlob) {
              NS.ui.toast('Pilih file video MP4/WebM terlebih dahulu.', 'warn');
              return;
            }
            record.sumber = 'upload';
            record.urlOrPreset = 'local_upload';
            record.videoBlob = uploadedVideoBlob;
            record.durasi = 'Video Petugas';
            record.panduanTeks = [hasilEdukasi];
            if (isEdit && (current.sumber === 'builtin' || current.isBuiltin)) {
              record.editedByPetugas = true;
              if (current.isBuiltin) record.isBuiltin = true;
            }
          } else if (isEdit && current.sumber === 'builtin') {
            const animKey = String(fd.get('animKey') || current.urlOrPreset || 'ht_periksa');
            const judulLangkah = String(fd.get('judulLangkah') || firstStep.judulLangkah || judul).trim();
            const layarTeks = String(fd.get('layarTeks') || firstStep.layarTeks || hasilEdukasi).trim();
            const updatedSteps = Array.isArray(current.langkahDetail) && current.langkahDetail.length > 0
              ? current.langkahDetail.map((st, idx) => (idx === 0
                  ? {
                      ...st,
                      animKey,
                      judulLangkah,
                      layarTeks,
                      narasi: layarTeks || st.narasi,
                      audioBlob: recordedAudioBlob || st.audioBlob || null,
                      audioDur: recordedAudioBlob ? Math.max(3, recordedAudioDur || st.audioDur || 12) : st.audioDur
                    }
                  : st))
              : [{
                  animKey,
                  judulLangkah,
                  hitungan: 'Panduan Petugas',
                  layarTeks,
                  narasi: layarTeks,
                  audioBlob: recordedAudioBlob || null,
                  audioUrl: null,
                  audioDur: recordedAudioBlob ? Math.max(3, recordedAudioDur || 15) : 12,
                  jedaDetik: 5
                }];
            record.sumber = 'builtin';
            record.urlOrPreset = current.urlOrPreset;
            record.sumberStandar = current.sumberStandar || '';
            record.audioSelesaiUrl = current.audioSelesaiUrl || 'assets/audio/edu/selesai.mp3';
            record.panduanTeks = current.panduanTeks || [hasilEdukasi];
            record.langkahDetail = updatedSteps;
            record.editedByPetugas = true;
          } else {
            const animKey = String(fd.get('animKey') || 'ht_periksa');
            const judulLangkah = String(fd.get('judulLangkah') || judul).trim();
            const layarTeks = String(fd.get('layarTeks') || hasilEdukasi).trim();
            const audioDur = recordedAudioBlob ? Math.max(3, recordedAudioDur || 15) : 12;

            record.sumber = 'petugas_animasi';
            record.urlOrPreset = animKey;
            const totalS = Math.round(audioDur) + 5;
            record.durasi = `${String(Math.floor(totalS / 60)).padStart(2, '0')}:${String(totalS % 60).padStart(2, '0')}`;
            record.panduanTeks = [`1. ${layarTeks}`];
            record.langkahDetail = [
              {
                animKey,
                judulLangkah,
                hitungan: 'Panduan Petugas',
                layarTeks,
                narasi: layarTeks,
                audioBlob: recordedAudioBlob || null,
                audioUrl: recordedAudioBlob ? null : firstStep.audioUrl || null,
                audioDur,
                jedaDetik: 5
              }
            ];
          }

          await NS.db.put('edukasi_media', record);
          cleanupUrls();
          NS.ui.closeModal();
          NS.ui.toast('Video & hasil edukasi berhasil disimpan dan dikirim ke akun lansia!', 'success');
          if (typeof onSaved === 'function') onSaved(record);
        };
      }
    });
  }

  async function render(container, ctx) {
    if (ctx && ctx.session) NS.auth.assertRole(ctx.session, 'petugas');
    const draw = async () => {
      const [mediaList, lansiaList] = await Promise.all([
        NS.db.getAll('edukasi_media'),
        NS.db.getAll('lansia_profiles')
      ]);

      const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));
      const videos = mediaList.filter((m) => m.tipe === 'video');
      const customVideos = videos.filter((v) => v.sumber !== 'builtin' && !v.isBuiltin);
      const builtinVideos = videos.filter((v) => v.sumber === 'builtin' || v.isBuiltin);

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">Video &amp; Hasil Edukasi Lansia</h1>
              <p style="margin:4px 0 0;color:var(--color-text-muted);">
                Tambahkan video penyuluhan dan catatan hasil edukasi agar bisa dilihat dan diputar langsung di akun lansia.
              </p>
            </div>
            <button type="button" class="btn btn-primary" id="btn-add-edu-main">+ Tambah Video &amp; Hasil Edukasi</button>
          </div>

          <div class="card stack-md">
            <div class="card-header" style="margin-bottom:4px;">
              <h2 class="card-title">📌 Hasil Edukasi &amp; Video dari Petugas (${customVideos.length})</h2>
              <span class="badge badge-info">Langsung Tampil di Akun Lansia</span>
            </div>

            ${customVideos.length === 0 ? `
              <div class="alert-box info">
                Belum ada video atau hasil edukasi yang ditambahkan petugas. Tekan <strong>+ Tambah Video &amp; Hasil Edukasi</strong> untuk membuat materi baru atau merekam suara panduan untuk lansia.
              </div>
            ` : `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Judul &amp; Hasil Edukasi</th>
                      <th>Untuk Lansia</th>
                      <th>Jenis Video</th>
                      <th>Petugas</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${customVideos.map((v) => {
                      const targetLabel = !v.targetLansiaId || v.targetLansiaId === 'all'
                        ? 'Semua Lansia'
                        : (lansiaMap[v.targetLansiaId]?.nama || 'Lansia Terpilih');
                      const srcLabel = v.sumber === 'upload'
                        ? 'Video MP4'
                        : v.sumber === 'url'
                          ? 'Tautan Video'
                          : 'Animasi + Suara';
                      return `
                        <tr>
                          <td>${NS.utils.formatDateID(v.tanggalEdukasi || NS.utils.todayISO())}</td>
                          <td>
                            <strong>${NS.utils.escapeHtml(v.judul)}</strong>
                            <div style="font-size:0.82rem;color:var(--color-text-secondary);margin-top:4px;">
                              ${NS.utils.escapeHtml(v.hasilEdukasi || v.deskripsi || '-')}
                            </div>
                          </td>
                          <td><span class="badge badge-hijau">${NS.utils.escapeHtml(targetLabel)}</span></td>
                          <td><span class="badge badge-info">${srcLabel}</span></td>
                          <td>${NS.utils.escapeHtml(v.petugasNama || '-')}</td>
                          <td>
                            <div class="row-wrap" style="gap:6px;">
                              ${(v.sumber === 'url' || v.sumber === 'upload') ? `<button type="button" class="btn btn-soft btn-sm" data-play-edu="${v.id}">▶ Putar</button>` : ''}
                              <button type="button" class="btn btn-secondary btn-sm" data-edit-edu="${v.id}">Edit</button>
                              <button type="button" class="btn btn-danger btn-sm" data-del-edu="${v.id}">Hapus</button>
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>

          <div class="card stack-md">
            <div class="card-header" style="margin-bottom:4px;">
              <div>
                <h2 class="card-title">🎬 Daftar Video Edukasi Bawaan (Siap Pakai untuk Lansia)</h2>
                <p style="margin:2px 0 0;font-size:0.84rem;color:var(--color-text-muted);">
                  Semua video sudah dilengkapi suara Bahasa Indonesia yang jelas. Petugas juga bisa merekam suara asli sendiri untuk tiap langkah video.
                </p>
              </div>
              <span class="badge badge-hijau">${builtinVideos.length} Video Aktif</span>
            </div>
            <div class="grid-2">
              ${builtinVideos.map((v) => {
                const isYt = v.sumber === 'url';
                const hasCustomVoice = !isYt && Array.isArray(v.langkahDetail) && v.langkahDetail.some((s) => Boolean(s.audioBlob));
                return `
                  <div class="stack-sm" style="padding:14px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                    <div class="row-between">
                      <strong>${NS.utils.escapeHtml(v.judul)}</strong>
                      <span class="badge badge-info">${NS.utils.escapeHtml(v.durasi || '-')}</span>
                    </div>
                    <div style="font-size:0.84rem;color:var(--color-text-secondary);">
                      ${NS.utils.escapeHtml(v.deskripsi || '')}
                    </div>
                    <div class="row-between" style="padding-top:4px;gap:8px;flex-wrap:wrap;">
                      <span class="badge ${isYt ? 'badge-info' : hasCustomVoice ? 'badge-hijau' : 'badge-neutral'}">
                        ${isYt ? '📺 Video YouTube Embed' : hasCustomVoice ? '🎙️ Memakai Suara Asli Petugas' : '🔊 Suara Indonesia Bawaan'}
                      </span>
                      <div class="row-wrap" style="gap:6px;">
                        ${isYt
                          ? `<button type="button" class="btn btn-primary btn-sm" data-play-edu="${v.id}">▶ Putar Video</button>`
                          : `<button type="button" class="btn btn-soft btn-sm" data-voice-builtin="${v.id}">🎙️ Rekam / Ganti Suara</button>`}
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-builtin="${v.id}">Edit</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del-edu="${v.id}">Hapus</button>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;

      container.querySelector('#btn-add-edu-main').onclick = () => {
        openEditorModal({ session: ctx.session, onSaved: draw });
      };

      container.querySelectorAll('[data-edit-edu]').forEach((btn) => {
        btn.onclick = () => {
          const item = customVideos.find((x) => x.id === btn.getAttribute('data-edit-edu'));
          if (item) openEditorModal({ existing: item, session: ctx.session, onSaved: draw });
        };
      });

      container.querySelectorAll('[data-edit-builtin]').forEach((btn) => {
        btn.onclick = () => {
          const item = builtinVideos.find((x) => x.id === btn.getAttribute('data-edit-builtin'));
          if (item) openEditorModal({ existing: item, session: ctx.session, onSaved: draw });
        };
      });

      container.querySelectorAll('[data-del-edu]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-del-edu');
          NS.ui.confirmDialog('Hapus Materi Edukasi', 'Yakin ingin menghapus video dan catatan edukasi ini?', async () => {
            await NS.db.remove('edukasi_media', id);
            if (NS.seed && typeof NS.seed.markBuiltinDeleted === 'function') {
              NS.seed.markBuiltinDeleted(id);
            }
            NS.ui.toast('Materi edukasi dihapus.', 'info');
            draw();
          });
        };
      });

      container.querySelectorAll('[data-play-edu]').forEach((btn) => {
        btn.onclick = () => {
          const item = videos.find((x) => x.id === btn.getAttribute('data-play-edu'));
          if (!item) return;
          const ytEmbed = item.sumber === 'url' && NS.views?.lansiaEdukasi?.toYouTubeEmbed
            ? NS.views.lansiaEdukasi.toYouTubeEmbed(item.urlOrPreset)
            : null;
          let objUrl = null;
          if (item.sumber === 'upload' && item.videoBlob instanceof Blob) {
            objUrl = URL.createObjectURL(item.videoBlob);
          }
          const playerHtml = ytEmbed
            ? `<div class="yt-embed-wrap">
                 <iframe class="video-frame" src="${NS.utils.escapeHtml(ytEmbed)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="${NS.utils.escapeHtml(item.judul)}"></iframe>
               </div>`
            : objUrl
              ? `<video class="video-frame" controls playsinline src="${objUrl}"></video>`
              : `<video class="video-frame" controls playsinline src="${NS.utils.escapeHtml(item.urlOrPreset)}"></video>`;
          NS.ui.openModal({
            title: item.judul,
            bodyHtml: `
              <div class="stack-md">
                ${playerHtml}
                <div class="row-wrap">
                  <span class="badge badge-info">${NS.utils.escapeHtml(item.kategori || '-')}</span>
                  ${item.sumberStandar ? `<span class="badge badge-hijau">${NS.utils.escapeHtml(item.sumberStandar)}</span>` : ''}
                </div>
                <p style="margin:0;color:var(--color-text-secondary);font-size:var(--text-sm);">${NS.utils.escapeHtml(item.hasilEdukasi || item.deskripsi || '')}</p>
              </div>
            `,
            onMount: () => {
              const closeBtn = document.getElementById('modal-close-btn');
              if (closeBtn && objUrl) {
                closeBtn.addEventListener('click', () => {
                  try { URL.revokeObjectURL(objUrl); } catch (_e) {}
                }, { once: true });
              }
            }
          });
        };
      });

      container.querySelectorAll('[data-voice-builtin]').forEach((btn) => {
        btn.onclick = () => {
          const vid = builtinVideos.find((x) => x.id === btn.getAttribute('data-voice-builtin'));
          if (vid) openBuiltinVoiceModal(vid, draw);
        };
      });
    };

    await draw();
  }

  function openBuiltinVoiceModal(video, onSaved) {
    const steps = (video.langkahDetail || []).map((s) => ({ ...s }));
    let mediaRecorder = null;
    let recIdx = -1;
    let previewUrls = {};

    const revokeAll = () => {
      Object.values(previewUrls).forEach((u) => {
        try { URL.revokeObjectURL(u); } catch (_e) {}
      });
      previewUrls = {};
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try { mediaRecorder.stop(); } catch (_e) {}
      }
    };

    const getAudioDuration = (blob) => new Promise((resolve) => {
      const u = URL.createObjectURL(blob);
      const a = new Audio();
      a.onloadedmetadata = () => {
        const d = Number.isFinite(a.duration) && a.duration > 0 ? Number(a.duration.toFixed(2)) : 12;
        URL.revokeObjectURL(u);
        resolve(d);
      };
      a.onerror = () => {
        URL.revokeObjectURL(u);
        resolve(12);
      };
      a.src = u;
    });

    const renderBody = (bodyEl) => {
      revokeAll();
      bodyEl.innerHTML = `
        <div class="stack-md">
          <div class="alert-box info">
            Rekam langsung suara asli petugas/peneliti (bukan suara sistem) atau unggah file MP3/WAV untuk tiap langkah video <strong>${NS.utils.escapeHtml(video.judul)}</strong>.
          </div>
          <div class="stack-sm">
            ${steps.map((s, idx) => {
              let srcUrl = s.audioUrl || '';
              if (s.audioBlob instanceof Blob) {
                srcUrl = URL.createObjectURL(s.audioBlob);
                previewUrls[idx] = srcUrl;
              }
              return `
                <div class="voice-note-box stack-sm">
                  <div class="row-between">
                    <strong>Langkah ${idx + 1}: ${NS.utils.escapeHtml(s.judulLangkah)}</strong>
                    <span class="badge ${s.audioBlob ? 'badge-hijau' : 'badge-neutral'}">
                      ${s.audioBlob ? '🎙️ Suara Asli Petugas' : 'Suara Bawaan'}
                    </span>
                  </div>
                  <div style="font-size:0.84rem;color:var(--color-text-secondary);">
                    Naskah panduan: "${NS.utils.escapeHtml(s.narasi || s.layarTeks || '')}"
                  </div>
                  <div class="row-wrap">
                    <button type="button" class="btn btn-primary btn-sm" data-step-rec="${idx}">🎙️ Rekam Suara</button>
                    <button type="button" class="btn btn-danger btn-sm hidden" data-step-stop="${idx}"><span class="rec-pulse"></span> Selesai Rekam</button>
                    <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                      📂 Unggah MP3/WAV
                      <input type="file" data-step-file="${idx}" accept="audio/*" style="display:none;" />
                    </label>
                    ${s.audioBlob ? `<button type="button" class="btn btn-soft btn-sm" data-step-reset="${idx}">↺ Pakai Suara Bawaan</button>` : ''}
                  </div>
                  ${srcUrl ? `<audio controls src="${srcUrl}" style="width:100%;"></audio>` : ''}
                </div>
              `;
            }).join('')}
          </div>
          <div class="row-between" style="padding-top:6px;">
            <span class="form-hint">Perubahan langsung berlaku di akun semua lansia.</span>
            <button type="button" class="btn btn-primary btn-lg" id="btn-save-builtin-voices">Simpan Semua Suara Video</button>
          </div>
        </div>
      `;

      bodyEl.querySelectorAll('[data-step-rec]').forEach((btn) => {
        btn.onclick = async () => {
          const idx = Number(btn.getAttribute('data-step-rec'));
          if (recIdx !== -1) {
            NS.ui.toast('Hentikan rekaman langkah yang sedang berjalan dulu.', 'warn');
            return;
          }
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
            NS.ui.toast('Mikrofon belum tersedia di perangkat ini. Gunakan tombol Unggah MP3/WAV.', 'warn');
            return;
          }
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const chunks = [];
            recIdx = idx;
            mediaRecorder = new MediaRecorder(stream);
            mediaRecorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) chunks.push(ev.data);
            };
            mediaRecorder.onstop = async () => {
              stream.getTracks().forEach((t) => t.stop());
              const blob = new Blob(chunks, { type: 'audio/webm' });
              const dur = await getAudioDuration(blob);
              steps[idx].audioBlob = blob;
              steps[idx].audioDur = dur;
              recIdx = -1;
              NS.ui.toast(`Rekaman Langkah ${idx + 1} tersimpan (${dur} dtk).`, 'success');
              renderBody(bodyEl);
            };
            mediaRecorder.start();
            btn.classList.add('hidden');
            const stopBtn = bodyEl.querySelector(`[data-step-stop="${idx}"]`);
            if (stopBtn) stopBtn.classList.remove('hidden');
          } catch (_e) {
            recIdx = -1;
            NS.ui.toast('Izin mikrofon belum diaktifkan di browser.', 'warn');
          }
        };
      });

      bodyEl.querySelectorAll('[data-step-stop]').forEach((btn) => {
        btn.onclick = () => {
          if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
          }
        };
      });

      bodyEl.querySelectorAll('[data-step-file]').forEach((inp) => {
        inp.onchange = async (ev) => {
          const idx = Number(inp.getAttribute('data-step-file'));
          const file = ev.target.files[0];
          if (!file) return;
          const dur = await getAudioDuration(file);
          steps[idx].audioBlob = file;
          steps[idx].audioDur = dur;
          NS.ui.toast(`File suara Langkah ${idx + 1} dipilih (${dur} dtk).`, 'success');
          renderBody(bodyEl);
        };
      });

      bodyEl.querySelectorAll('[data-step-reset]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-step-reset'));
          delete steps[idx].audioBlob;
          NS.ui.toast(`Langkah ${idx + 1} dikembalikan ke suara bawaan.`, 'info');
          renderBody(bodyEl);
        };
      });

      bodyEl.querySelector('#btn-save-builtin-voices').onclick = async () => {
        if (recIdx !== -1) {
          NS.ui.toast('Selesaikan rekaman suara terlebih dahulu.', 'warn');
          return;
        }
        const totalSec = steps.reduce((acc, s) => acc + (Number(s.audioDur) || 12) + (Number(s.jedaDetik) || 5), 0);
        const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
        const ss = String(Math.floor(totalSec % 60)).padStart(2, '0');
        await NS.db.put('edukasi_media', {
          ...video,
          durasi: `${mm}:${ss}`,
          langkahDetail: steps,
          customVoiceUpdatedAt: new Date().toISOString()
        });
        revokeAll();
        NS.ui.closeModal();
        NS.ui.toast('Suara asli petugas berhasil disimpan ke video edukasi!', 'success');
        if (typeof onSaved === 'function') onSaved();
      };
    };

    NS.ui.openModal({
      title: `Rekam Suara Asli: ${video.judul}`,
      bodyHtml: '<div id="builtin-voice-host"></div>',
      onMount: (bodyEl) => {
        renderBody(bodyEl);
      }
    });
  }

  NS.views = NS.views || {};
  NS.views.petugasEdukasi = { render, openEditorModal };
})();
