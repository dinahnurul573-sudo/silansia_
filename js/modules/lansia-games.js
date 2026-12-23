(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const GAME_META = {
    picture: { title: 'Tebak Gambar & Suara', desc: 'Tebak gambar sehat acak sambil mendengarkan suara petunjuk.', icon: '🖼️' },
    memory: { title: 'Kartu Memori Bergambar', desc: 'Cari 2 gambar yang sama. Gambar selalu diacak setiap main lagi.', icon: '🍓' },
    math: { title: 'Hitung Belanja Pasar', desc: 'Latihan hitung belanja sayur & buah acak dengan suara soal.', icon: '🧮' },
    pattern: { title: 'Urutan Warna & Nada', desc: 'Ikuti urutan nyala warna dan nada yang selalu baru.', icon: '🎨' },
    voicenote: { title: 'Rekam Suara & Ingat 3 Kata', desc: 'Acak 3 kata sehari-hari dan rekam suara Anda untuk melatih ingatan.', icon: '🎙️' }
  };

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const PICTURE_ITEMS = [
    { key: 'apel', label: 'Buah Apel', hint: 'Buah berwarna merah segar yang baik untuk jantung dan pencernaan.' },
    { key: 'pisang', label: 'Buah Pisang', hint: 'Buah kuning manis yang kaya kalium untuk menjaga tekanan darah.' },
    { key: 'wortel', label: 'Sayur Wortel', hint: 'Sayuran berwarna oranye yang sangat baik untuk kesehatan mata.' },
    { key: 'air', label: 'Gelas Air Putih', hint: 'Minuman sehat setiap hari enam sampai delapan gelas agar tubuh tidak lemas.' },
    { key: 'bunga', label: 'Bunga Melati', hint: 'Bunga harum berwarna indah yang sering ditanam di halaman rumah.' },
    { key: 'matahari', label: 'Matahari Pagi', hint: 'Sinar pagi hangat yang membantu tubuh mendapatkan vitamin D alami.' },
    { key: 'jam', label: 'Jam Dinding', hint: 'Alat penunjuk waktu agar tidak lupa jadwal makan dan minum obat.' },
    { key: 'payung', label: 'Payung Pelindung', hint: 'Benda untuk melindungi kepala saat hujan atau panas terik di luar rumah.' },
    { key: 'ikan', label: 'Ikan Segar', hint: 'Lauk sehat tinggi protein yang baik untuk kekuatan otot dan otak lansia.' },
    { key: 'telur', label: 'Telur Rebus', hint: 'Lauk bergizi tinggi yang mudah dicerna untuk sarapan pagi sehat.' },
    { key: 'sapu', label: 'Sapu Rumah', hint: 'Alat kebersihan untuk menjaga lantai tetap bersih dan aman dari kotoran.' },
    { key: 'topi', label: 'Topi Santai', hint: 'Pelindung kepala agar nyaman saat berjalan santai di pagi hari.' }
  ];

  function getSvgIllustration(key) {
    const svgs = {
      apel: `<svg viewBox="0 0 100 100" width="84" height="84"><circle cx="50" cy="56" r="28" fill="#ef4444"/><path d="M50 28 C52 16 62 14 66 18 C62 24 54 28 50 28 Z" fill="#22c55e"/><line x1="50" y1="28" x2="50" y2="16" stroke="#78350f" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="46" r="5" fill="#fca5a5" opacity="0.6"/></svg>`,
      pisang: `<svg viewBox="0 0 100 100" width="84" height="84"><path d="M24 68 Q48 82 78 34 Q68 62 24 68 Z" fill="#facc15" stroke="#ca8a04" stroke-width="3"/><path d="M26 66 Q50 74 74 36" fill="none" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/></svg>`,
      wortel: `<svg viewBox="0 0 100 100" width="84" height="84"><polygon points="34,36 66,36 50,84" fill="#f97316"/><path d="M50 36 L40 16 M50 36 L50 14 M50 36 L60 16" stroke="#16a34a" stroke-width="5" stroke-linecap="round"/></svg>`,
      air: `<svg viewBox="0 0 100 100" width="84" height="84"><polygon points="30,24 70,24 64,82 36,82" fill="#e0f2fe" stroke="#0284c7" stroke-width="4"/><polygon points="33,44 67,44 63,80 37,80" fill="#38bdf8"/></svg>`,
      bunga: `<svg viewBox="0 0 100 100" width="84" height="84"><circle cx="50" cy="30" r="14" fill="#f472b6"/><circle cx="70" cy="46" r="14" fill="#f472b6"/><circle cx="62" cy="68" r="14" fill="#f472b6"/><circle cx="38" cy="68" r="14" fill="#f472b6"/><circle cx="30" cy="46" r="14" fill="#f472b6"/><circle cx="50" cy="50" r="13" fill="#facc15"/></svg>`,
      matahari: `<svg viewBox="0 0 100 100" width="84" height="84"><circle cx="50" cy="50" r="22" fill="#facc15" stroke="#eab308" stroke-width="3"/><g stroke="#f59e0b" stroke-width="4" stroke-linecap="round"><line x1="50" y1="14" x2="50" y2="22"/><line x1="50" y1="78" x2="50" y2="86"/><line x1="14" y1="50" x2="22" y2="50"/><line x1="78" y1="50" x2="86" y2="50"/><line x1="25" y1="25" x2="31" y2="31"/><line x1="69" y1="69" x2="75" y2="75"/><line x1="75" y1="25" x2="69" y2="31"/><line x1="31" y1="69" x2="25" y2="75"/></g></svg>`,
      jam: `<svg viewBox="0 0 100 100" width="84" height="84"><circle cx="50" cy="50" r="34" fill="#ffffff" stroke="#0f766e" stroke-width="5"/><line x1="50" y1="50" x2="50" y2="28" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/><line x1="50" y1="50" x2="68" y2="50" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="#0f766e"/></svg>`,
      payung: `<svg viewBox="0 0 100 100" width="84" height="84"><path d="M18 52 A32 32 0 0 1 82 52 Z" fill="#0284c7"/><line x1="50" y1="20" x2="50" y2="76" stroke="#78350f" stroke-width="4"/><path d="M50 76 A6 6 0 0 0 62 76" fill="none" stroke="#78350f" stroke-width="4" stroke-linecap="round"/></svg>`,
      ikan: `<svg viewBox="0 0 100 100" width="84" height="84"><ellipse cx="46" cy="50" rx="26" ry="18" fill="#38bdf8" stroke="#0369a1" stroke-width="3"/><polygon points="70,50 88,36 88,64" fill="#0284c7"/><circle cx="34" cy="46" r="4" fill="#0f172a"/></svg>`,
      telur: `<svg viewBox="0 0 100 100" width="84" height="84"><ellipse cx="50" cy="52" rx="22" ry="29" fill="#fef3c7" stroke="#d97706" stroke-width="3"/><ellipse cx="43" cy="42" rx="5" ry="9" fill="#ffffff" opacity="0.8"/></svg>`,
      sapu: `<svg viewBox="0 0 100 100" width="84" height="84"><line x1="50" y1="14" x2="50" y2="56" stroke="#92400e" stroke-width="6" stroke-linecap="round"/><polygon points="34,56 66,56 74,84 26,84" fill="#f59e0b" stroke="#b45309" stroke-width="3"/></svg>`,
      topi: `<svg viewBox="0 0 100 100" width="84" height="84"><path d="M26 56 A24 24 0 0 1 74 56 Z" fill="#14b8a6" stroke="#0f766e" stroke-width="3"/><ellipse cx="50" cy="58" rx="38" ry="9" fill="#0d9488"/></svg>`
    };
    return svgs[key] || svgs.apel;
  }

  async function render(container, ctx) {
    const lid = ctx.session.userId;
    let selectedGame = 'picture';
    let difficulty = 'Santai';

    const saveScore = async (gameType, skor, akurasi, durasiDetik) => {
      await NS.db.put('cognitive_scores', {
        id: NS.utils.uid('cog'),
        lansiaId: lid,
        gameType,
        level: difficulty,
        skor,
        akurasi,
        durasiDetik,
        tanggal: NS.utils.todayISO()
      });
      NS.audio.playGameCue('win');
      NS.ui.toast(`Hebat! Skor ${skor} tersimpan ke catatan latihan otak.`, 'success');
    };

    const drawShell = async () => {
      const scores = await NS.db.getByIndex('cognitive_scores', 'lansiaId', lid);
      const sortedScores = [...scores].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:var(--text-2xl);">Permainan Asah Otak Bahasa Indonesia (Gambar, Suara &amp; Acak)</h1>
              <p style="margin:4px 0 0;color:var(--color-text-secondary);">
                Semua permainan otomatis diacak dan bisa dimainkan berulang kali untuk melatih daya ingat, fokus, dan berhitung.
              </p>
            </div>
            <div class="row-wrap">
              <span style="font-weight:600;">Tingkat:</span>
              <div class="tab-bar">
                <button type="button" class="tab-btn ${difficulty === 'Santai' ? 'active' : ''}" data-diff="Santai">Santai</button>
                <button type="button" class="tab-btn ${difficulty === 'Tantangan' ? 'active' : ''}" data-diff="Tantangan">Tantangan</button>
              </div>
            </div>
          </div>

          <div class="grid-3">
            ${Object.entries(GAME_META).map(([key, g]) => `
              <button type="button" class="card" data-game="${key}" style="text-align:left;cursor:pointer;border:2px solid ${selectedGame === key ? 'var(--color-primary)' : 'var(--color-border)'};background:${selectedGame === key ? 'var(--color-primary-tint)' : '#fff'};">
                <div style="font-size:2rem;margin-bottom:6px;">${g.icon}</div>
                <strong style="display:block;font-size:var(--text-base);">${g.title}</strong>
                <span style="font-size:var(--text-xs);color:var(--color-text-secondary);">${g.desc}</span>
              </button>
            `).join('')}
          </div>

          <div class="card" id="game-stage"></div>

          <div class="card">
            <h3 class="card-title" style="margin-bottom:10px;">Catatan Skor Latihan Otak Terbaru (${scores.length} Sesi)</h3>
            ${sortedScores.length === 0 ? `<p style="color:var(--color-text-muted);">Belum ada skor tersimpan. Ayo mainkan satu permainan!</p>` : `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Permainan</th>
                      <th>Tingkat</th>
                      <th>Skor</th>
                      <th>Akurasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${sortedScores.slice(0, 6).map((s) => `
                      <tr>
                        <td>${NS.utils.formatDateID(s.tanggal)}</td>
                        <td><strong>${GAME_META[s.gameType]?.title || s.gameType}</strong></td>
                        <td>${NS.utils.escapeHtml(s.level)}</td>
                        <td><span class="badge badge-hijau">${s.skor}</span></td>
                        <td>${s.akurasi}%</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        </div>
      `;

      container.querySelectorAll('[data-diff]').forEach((b) => {
        b.onclick = () => {
          difficulty = b.getAttribute('data-diff');
          drawShell();
        };
      });
      container.querySelectorAll('[data-game]').forEach((b) => {
        b.onclick = () => {
          NS.audio.stopSpeech();
          selectedGame = b.getAttribute('data-game');
          drawShell();
        };
      });

      const stage = container.querySelector('#game-stage');
      if (selectedGame === 'picture') mountPictureGame(stage);
      else if (selectedGame === 'memory') mountMemoryGame(stage);
      else if (selectedGame === 'math') mountMathGame(stage);
      else if (selectedGame === 'pattern') mountPatternGame(stage);
      else mountVoiceNoteGame(stage);
    };

    function mountPictureGame(stage) {
      const picked = shuffleArray(PICTURE_ITEMS).slice(0, 5);
      const bank = picked.map((item) => {
        const others = shuffleArray(PICTURE_ITEMS.filter((x) => x.key !== item.key)).slice(0, 3).map((x) => x.label);
        return {
          key: item.key,
          ans: item.label,
          hint: item.hint,
          opts: shuffleArray([item.label, ...others])
        };
      });
      let idx = 0;
      let correct = 0;
      const startTime = Date.now();

      const renderP = () => {
        if (idx >= bank.length) {
          const skor = correct * 20;
          stage.innerHTML = `
            <div class="stack-md" style="text-align:center;padding:18px;">
              <h2>🎉 Luar Biasa! Benar ${correct} dari ${bank.length} Gambar</h2>
              <p style="font-size:var(--text-lg);">Skor Anda: <strong>${skor}</strong></p>
              <div class="row-wrap" style="justify-content:center;">
                <button type="button" class="btn btn-primary btn-lg" id="pic-again">🎲 Main Lagi (Soal Acak Baru)</button>
              </div>
            </div>
          `;
          stage.querySelector('#pic-again').onclick = () => mountPictureGame(stage);
          return;
        }
        const item = bank[idx];
        stage.innerHTML = `
          <div class="stack-md">
            <div class="row-between">
              <h2 class="card-title">🖼️ Tebak Gambar &amp; Suara (Soal Acak)</h2>
              <div class="row-wrap">
                <span class="badge badge-info">Gambar ${idx + 1} dari ${bank.length}</span>
                <button type="button" class="btn btn-soft btn-sm" id="pic-reshuffle">🎲 Acak Soal Baru</button>
              </div>
            </div>
            <div class="game-svg-card">${getSvgIllustration(item.key)}</div>
            <div class="alert-box info row-between">
              <span style="font-size:var(--text-base);"><strong>Petunjuk:</strong> ${NS.utils.escapeHtml(item.hint)}</span>
              <button type="button" class="btn btn-soft btn-sm" id="pic-speak">🔊 Dengar Suara</button>
            </div>
            <div class="grid-2">
              ${item.opts.map((o) => `<button type="button" class="btn btn-secondary btn-lg" data-popt="${o}">${o}</button>`).join('')}
            </div>
          </div>
        `;
        stage.querySelector('#pic-reshuffle').onclick = () => mountPictureGame(stage);
        stage.querySelector('#pic-speak').onclick = () => NS.audio.speak(`Petunjuk gambar: ${item.hint}`);
        stage.querySelectorAll('[data-popt]').forEach((b) => {
          b.onclick = async () => {
            const pick = b.getAttribute('data-popt');
            if (pick === item.ans) {
              correct += 1;
              NS.audio.playGameCue('tap', 660);
              NS.audio.speak(`Benar sekali! Ini adalah ${item.ans}.`, { silentIfUnavailable: true });
              NS.ui.toast(`Benar! ${item.ans}`, 'success');
            } else {
              NS.audio.playGameCue('error');
              NS.ui.toast(`Jawabannya adalah: ${item.ans}`, 'warn');
            }
            idx += 1;
            if (idx >= bank.length) {
              const dur = Math.max(5, Math.round((Date.now() - startTime) / 1000));
              await saveScore('picture', correct * 20, Math.round((correct / bank.length) * 100), dur);
              renderP();
              return;
            }
            renderP();
          };
        });
      };
      renderP();
    }

    function mountMemoryGame(stage) {
      const pairCount = difficulty === 'Santai' ? 6 : 8;
      const chosen = shuffleArray(PICTURE_ITEMS).slice(0, pairCount);
      const cards = shuffleArray([...chosen, ...chosen]).map((it, idx) => ({
        id: idx,
        key: it.key,
        label: it.label.replace(/^(Buah|Sayur|Gelas|Bunga)\s+/i, ''),
        flipped: false,
        matched: false
      }));

      let openIds = [];
      let moves = 0;
      let locked = false;
      const startTime = Date.now();

      const renderBoard = () => {
        const matchedCount = cards.filter((c) => c.matched).length / 2;
        const finished = cards.every((c) => c.matched);
        stage.innerHTML = `
          <div class="stack-md">
            <div class="row-between">
              <h2 class="card-title">🍓 Kartu Memori Bergambar (${difficulty})</h2>
              <div class="row-wrap">
                <span class="badge badge-info">Pasangan: ${matchedCount}/${pairCount}</span>
                <span class="badge badge-neutral">Langkah: ${moves}</span>
                <button type="button" class="btn btn-soft btn-sm" id="mem-reset">🎲 Acak Kartu Baru</button>
              </div>
            </div>
            ${finished ? `
              <div class="alert-box hijau" style="text-align:center;">
                <strong>🎉 Hebat! Semua ${pairCount} pasangan gambar berhasil ditemukan dalam ${moves} langkah!</strong>
                <div style="margin-top:10px;">
                  <button type="button" class="btn btn-primary" id="mem-again">🎲 Main Lagi dengan Gambar Acak</button>
                </div>
              </div>
            ` : ''}
            <div class="memory-grid">
              ${cards.map((c) => `
                <button type="button" class="memory-tile ${c.flipped ? 'flipped' : ''} ${c.matched ? 'matched' : ''}" data-card="${c.id}">
                  ${c.flipped || c.matched
                    ? `<div style="transform:scale(0.62);margin:-14px;">${getSvgIllustration(c.key)}</div><span style="font-size:0.75rem;">${c.label}</span>`
                    : '❓'}
                </button>
              `).join('')}
            </div>
          </div>
        `;
        stage.querySelector('#mem-reset').onclick = () => mountMemoryGame(stage);
        const againBtn = stage.querySelector('#mem-again');
        if (againBtn) againBtn.onclick = () => mountMemoryGame(stage);

        stage.querySelectorAll('[data-card]').forEach((btn) => {
          btn.onclick = async () => {
            if (locked) return;
            const id = Number(btn.getAttribute('data-card'));
            const card = cards[id];
            if (card.flipped || card.matched) return;
            NS.audio.playGameCue('tap', 520);
            NS.audio.speak(card.label, { rate: 0.98, silentIfUnavailable: true });
            card.flipped = true;
            openIds.push(id);
            renderBoard();

            if (openIds.length === 2) {
              moves += 1;
              locked = true;
              const [aId, bId] = openIds;
              if (cards[aId].key === cards[bId].key) {
                cards[aId].matched = true;
                cards[bId].matched = true;
                openIds = [];
                locked = false;
                renderBoard();

                if (cards.every((c) => c.matched)) {
                  const dur = Math.max(5, Math.round((Date.now() - startTime) / 1000));
                  const acc = Math.min(100, Math.round((pairCount / moves) * 100));
                  const skor = Math.max(60, 120 - (moves - pairCount) * 5);
                  await saveScore('memory', skor, acc, dur);
                }
              } else {
                setTimeout(() => {
                  cards[aId].flipped = false;
                  cards[bId].flipped = false;
                  openIds = [];
                  locked = false;
                  renderBoard();
                }, 850);
              }
            }
          };
        });
      };
      renderBoard();
    }

    function mountMathGame(stage) {
      const marketPairs = [
        ['sayur bayam', 'buah pepaya'],
        ['ikan segar', 'tahu tempe'],
        ['wortel', 'buah pisang'],
        ['telur rebus', 'beras merah'],
        ['buah apel', 'sayur sawi']
      ];
      const count = 5;
      const questions = Array.from({ length: count }, () => {
        const pair = marketPairs[Math.floor(Math.random() * marketPairs.length)];
        const max = difficulty === 'Santai' ? 20 : 50;
        const a = Math.floor(Math.random() * max) + 5;
        const b = Math.floor(Math.random() * (max / 2)) + 2;
        const isAdd = Math.random() > 0.4;
        const big = Math.max(a, b) + 3;
        const small = Math.min(a, b);
        const realAns = isAdd ? a + b : big - small;
        const prompt = isAdd
          ? `Di pasar, Anda membeli ${pair[0]} Rp ${a}.000 dan ${pair[1]} Rp ${b}.000. Berapa jumlah total belanjanya?`
          : `Anda membawa uang Rp ${big}.000 lalu belanja ${pair[0]} Rp ${small}.000. Berapa uang kembaliannya?`;
        const opts = new Set([realAns]);
        while (opts.size < 4) {
          const delta = (Math.floor(Math.random() * 6) + 1) * (Math.random() > 0.5 ? 1 : -1);
          if (realAns + delta > 0) opts.add(realAns + delta);
        }
        return { prompt, ans: realAns, options: shuffleArray(Array.from(opts)) };
      });

      let idx = 0;
      let correct = 0;
      const startTime = Date.now();

      const renderQ = () => {
        if (idx >= questions.length) {
          const acc = Math.round((correct / questions.length) * 100);
          const skor = correct * 20;
          stage.innerHTML = `
            <div class="stack-md" style="text-align:center;padding:18px;">
              <h2>🎉 Selesai! Anda Menjawab ${correct} dari ${questions.length} Benar</h2>
              <p style="font-size:var(--text-lg);">Skor: <strong>${skor}</strong> | Akurasi: <strong>${acc}%</strong></p>
              <button type="button" class="btn btn-primary btn-lg" id="math-again">🎲 Main Lagi (Soal Acak Baru)</button>
            </div>
          `;
          stage.querySelector('#math-again').onclick = () => mountMathGame(stage);
          return;
        }
        const q = questions[idx];
        stage.innerHTML = `
          <div class="stack-md">
            <div class="row-between">
              <h2 class="card-title">🧮 Hitung Belanja Pasar (${difficulty})</h2>
              <div class="row-wrap">
                <span class="badge badge-info">Soal ${idx + 1} dari ${questions.length}</span>
                <button type="button" class="btn btn-soft btn-sm" id="math-reshuffle">🎲 Soal Baru</button>
              </div>
            </div>
            <div class="row-wrap" style="justify-content:center;">
              <div class="game-svg-card" style="width:100px;height:100px;">${getSvgIllustration('wortel')}</div>
              <div class="game-svg-card" style="width:100px;height:100px;">${getSvgIllustration('ikan')}</div>
            </div>
            <div class="alert-box info row-between" style="font-size:var(--text-lg);">
              <span>${q.prompt}</span>
              <button type="button" class="btn btn-soft btn-sm" id="math-speak">🔊 Bacakan Soal</button>
            </div>
            <div class="grid-2">
              ${q.options.map((o) => `
                <button type="button" class="btn btn-secondary btn-lg" data-ans="${o}">Rp ${o}.000</button>
              `).join('')}
            </div>
          </div>
        `;
        stage.querySelector('#math-reshuffle').onclick = () => mountMathGame(stage);
        stage.querySelector('#math-speak').onclick = () => NS.audio.speak(q.prompt);
        stage.querySelectorAll('[data-ans]').forEach((b) => {
          b.onclick = async () => {
            const val = Number(b.getAttribute('data-ans'));
            if (val === q.ans) {
              correct += 1;
              NS.audio.playGameCue('tap', 660);
              NS.ui.toast('Benar! Bagus sekali.', 'success');
            } else {
              NS.audio.playGameCue('error');
              NS.ui.toast(`Kurang tepat, jawabannya Rp ${q.ans}.000`, 'warn');
            }
            idx += 1;
            if (idx >= questions.length) {
              const dur = Math.max(5, Math.round((Date.now() - startTime) / 1000));
              await saveScore('math', correct * 20, Math.round((correct / questions.length) * 100), dur);
              renderQ();
              return;
            }
            renderQ();
          };
        });
      };
      renderQ();
    }

    function mountPatternGame(stage) {
      const pads = [
        { id: 0, label: 'Hijau', color: '#16a34a', freq: 329.63 },
        { id: 1, label: 'Biru', color: '#0284c7', freq: 392.0 },
        { id: 2, label: 'Kuning', color: '#d97706', freq: 440.0 },
        { id: 3, label: 'Merah', color: '#dc2626', freq: 523.25 }
      ];
      let seq = [];
      let userStep = 0;
      let playingSeq = false;
      const targetLen = difficulty === 'Santai' ? 4 : 6;
      const startTime = Date.now();

      const flashPad = (padId) => {
        const el = stage.querySelector(`[data-pad="${padId}"]`);
        if (!el) return;
        el.classList.add('lit');
        NS.audio.playGameCue('tap', pads[padId].freq);
        setTimeout(() => el.classList.remove('lit'), 420);
      };

      const playSequence = () => {
        playingSeq = true;
        userStep = 0;
        const msgEl = stage.querySelector('#simon-status');
        if (msgEl) msgEl.textContent = 'Perhatikan urutan warna yang menyala...';
        seq.forEach((pId, i) => {
          setTimeout(() => {
            flashPad(pId);
            if (i === seq.length - 1) {
              setTimeout(() => {
                playingSeq = false;
                if (msgEl) msgEl.textContent = `Giliran Anda! Ketuk ${seq.length} warna sesuai urutan.`;
              }, 500);
            }
          }, (i + 1) * 700);
        });
      };

      const nextRound = () => {
        seq.push(Math.floor(Math.random() * 4));
        playSequence();
      };

      stage.innerHTML = `
        <div class="stack-md" style="text-align:center;">
          <div class="row-between">
            <h2 class="card-title">🎨 Ikuti Urutan Warna &amp; Nada (Acak)</h2>
            <button type="button" class="btn btn-primary" id="simon-start">🎲 Mulai / Main Lagi</button>
          </div>
          <div id="simon-status" class="alert-box info">Tekan "Mulai / Main Lagi" lalu ikuti urutan warna yang menyala (Target: ${targetLen} langkah).</div>
          <div class="simon-grid">
            ${pads.map((p) => `
              <button type="button" class="simon-pad" data-pad="${p.id}" style="background:${p.color};">${p.label}</button>
            `).join('')}
          </div>
        </div>
      `;

      stage.querySelector('#simon-start').onclick = () => {
        seq = [];
        nextRound();
      };

      stage.querySelectorAll('[data-pad]').forEach((btn) => {
        btn.onclick = async () => {
          if (playingSeq || seq.length === 0) return;
          const id = Number(btn.getAttribute('data-pad'));
          flashPad(id);
          if (id === seq[userStep]) {
            userStep += 1;
            if (userStep === seq.length) {
              if (seq.length >= targetLen) {
                const dur = Math.max(5, Math.round((Date.now() - startTime) / 1000));
                await saveScore('pattern', 100, 100, dur);
                stage.querySelector('#simon-status').textContent = 'Luar biasa! Anda menyelesaikan seluruh urutan warna! Tekan Mulai lagi untuk urutan baru.';
                seq = [];
              } else {
                stage.querySelector('#simon-status').textContent = 'Bagus! Bersiap untuk urutan berikutnya...';
                setTimeout(nextRound, 900);
              }
            }
          } else {
            NS.audio.playGameCue('error');
            const achieved = Math.max(1, seq.length - 1);
            const skor = Math.round((achieved / targetLen) * 100);
            stage.querySelector('#simon-status').textContent = `Urutan belum tepat. Anda mencapai ${achieved} langkah. Tekan "Mulai / Main Lagi" untuk mencoba urutan acak baru.`;
            await saveScore('pattern', skor, skor, Math.max(5, Math.round((Date.now() - startTime) / 1000)));
            seq = [];
          }
        };
      });
    }

    async function mountVoiceNoteGame(stage) {
      const WORD_SETS = [
        'BOLA — MELATI — KURSI',
        'APEL — PAYUNG — JAM',
        'BUKU — PISANG — TOPI',
        'GELAS — BUNGA — SANDAL',
        'WORTEL — PIRING — SAPU',
        'IKAN — TELUR — SENDOK',
        'RUMAH — LAMPU — MEJA',
        'AIR — ROTI — BAJU'
      ];
      const TOPIC_PROMPTS = [
        { judul: 'Latihan Ingat 3 Kata Bahasa Indonesia', pickWordSet: true },
        { judul: 'Cerita Kegiatan Sehat Hari Ini', kata: 'SENAM — SARAPAN — OBAT', teks: 'Ceritakan secara santai kegiatan sehat yang sudah Anda lakukan hari ini dengan merekam suara Anda.' },
        { judul: 'Latihan Mengingat Hari & Keluarga', kata: 'NAMA — HARI — ALAMAT', teks: 'Sebutkan nama lengkap Anda, hari ini hari apa, dan satu nama keluarga yang Anda sayangi.' }
      ];

      let activeModeIdx = 0;
      let activeWords = WORD_SETS[Math.floor(Math.random() * WORD_SETS.length)];
      let isRecording = false;
      let mediaRecorder = null;
      let audioChunks = [];

      const randomizePrompt = () => {
        activeModeIdx = Math.floor(Math.random() * TOPIC_PROMPTS.length);
        activeWords = WORD_SETS[Math.floor(Math.random() * WORD_SETS.length)];
      };

      const renderVN = async () => {
        const notes = await NS.db.getByIndex('voice_notes', 'lansiaId', lid);
        const sortedNotes = [...notes].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        const base = TOPIC_PROMPTS[activeModeIdx];
        const curKata = base.pickWordSet ? activeWords : base.kata;
        const curTeks = base.pickWordSet
          ? `Dengarkan tiga kata ini: ${activeWords.replace(/—/g, ',')}. Ulangi dan rekam suara Anda menggunakan tombol di bawah.`
          : base.teks;

        stage.innerHTML = `
          <div class="stack-md">
            <div class="row-between">
              <h2 class="card-title">🎙️ Latihan Rekam Suara &amp; Ingat 3 Kata</h2>
              <button type="button" class="btn btn-soft btn-sm" id="vn-next-prompt">🎲 Acak Kata &amp; Tema Baru</button>
            </div>

            <div class="voice-note-box stack-md">
              <div class="row-between">
                <strong>${NS.utils.escapeHtml(base.judul)}</strong>
                <button type="button" class="btn btn-soft btn-sm" id="vn-play-guide">🔊 Putar Suara Panduan</button>
              </div>
              <div style="font-size:var(--text-xl);font-weight:800;color:var(--color-primary);letter-spacing:0.04em;">
                ${NS.utils.escapeHtml(curKata)}
              </div>
              <p style="margin:0;color:var(--color-text-secondary);">${NS.utils.escapeHtml(curTeks)}</p>

              <div class="row-wrap">
                ${!isRecording ? `
                  <button type="button" class="btn btn-primary btn-lg" id="vn-start-rec">🎙️ Mulai Rekam Suara Saya</button>
                ` : `
                  <button type="button" class="btn btn-danger btn-lg" id="vn-stop-rec"><span class="rec-pulse"></span> Selesai &amp; Simpan Rekaman</button>
                `}
              </div>
            </div>

            <div>
              <h3 style="margin:0 0 8px;font-size:var(--text-base);">Rekaman Suara Anda (${sortedNotes.length})</h3>
              ${sortedNotes.length === 0 ? `<p style="color:var(--color-text-muted);">Belum ada rekaman suara. Tekan tombol rekam di atas untuk mencoba.</p>` : `
                <div class="stack-sm">
                  ${sortedNotes.slice(0, 5).map((n) => `
                    <div class="row-between" style="padding:12px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface-muted);">
                      <div style="flex:1;">
                        <strong>${NS.utils.escapeHtml(n.judul)}</strong>
                        <div style="font-size:var(--text-xs);color:var(--color-text-muted);">${NS.utils.formatDateID(n.tanggal)}</div>
                        ${n.audioDataUrl ? `<audio controls src="${n.audioDataUrl}" style="width:100%;margin-top:8px;"></audio>` : ''}
                      </div>
                      <button type="button" class="btn btn-danger btn-sm" data-del-vn="${n.id}">Hapus</button>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>
          </div>
        `;

        stage.querySelector('#vn-next-prompt').onclick = () => {
          randomizePrompt();
          renderVN();
        };

        stage.querySelector('#vn-play-guide').onclick = () => {
          NS.audio.speak(curTeks);
        };

        const startBtn = stage.querySelector('#vn-start-rec');
        if (startBtn) {
          startBtn.onclick = async () => {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
              NS.ui.toast('Perangkat ini belum mendukung rekam mikrofon. Gunakan tombol suara panduan di atas.', 'warn');
              return;
            }
            try {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              audioChunks = [];
              mediaRecorder = new MediaRecorder(stream);
              mediaRecorder.ondataavailable = (ev) => {
                if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
              };
              mediaRecorder.onstop = async () => {
                stream.getTracks().forEach((t) => t.stop());
                const blob = new Blob(audioChunks, { type: 'audio/webm' });
                const reader = new FileReader();
                reader.onloadend = async () => {
                  await NS.db.put('voice_notes', {
                    id: NS.utils.uid('vn'),
                    lansiaId: lid,
                    tanggal: NS.utils.todayISO(),
                    judul: `${base.judul} (${curKata})`,
                    audioDataUrl: reader.result,
                    createdAt: new Date().toISOString()
                  });
                  await saveScore('voicenote', 100, 100, 15);
                  isRecording = false;
                  renderVN();
                };
                reader.readAsDataURL(blob);
              };
              mediaRecorder.start();
              isRecording = true;
              renderVN();
            } catch (_err) {
              NS.ui.toast('Izin mikrofon belum diaktifkan di browser.', 'warn');
            }
          };
        }

        const stopBtn = stage.querySelector('#vn-stop-rec');
        if (stopBtn) {
          stopBtn.onclick = () => {
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
              mediaRecorder.stop();
            }
          };
        }

        stage.querySelectorAll('[data-del-vn]').forEach((b) => {
          b.onclick = async () => {
            await NS.db.remove('voice_notes', b.getAttribute('data-del-vn'));
            NS.ui.toast('Rekaman suara dihapus.', 'info');
            renderVN();
          };
        });
      };

      await renderVN();
    }

    await drawShell();
  }

  NS.views = NS.views || {};
  NS.views.lansiaGames = { render };
})();