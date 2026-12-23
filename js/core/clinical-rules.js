(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const STATUS_RANK = { hijau: 0, kuning: 1, merah: 2 };
  const STATUS_LABEL = {
    hijau: 'Normal / Baik',
    kuning: 'Waspada',
    merah: 'Risiko Tinggi'
  };

  const PEDOMAN_RUJUKAN = [
    {
      parameter: 'Tekanan Darah',
      sumber: 'Keputusan Menteri Kesehatan RI Nomor HK.01.07/MENKES/2015/2023 tentang Petunjuk Teknis Integrasi Pelayanan Kesehatan Primer, Tabel 22: Klasifikasi Hipertensi pada Dewasa',
      catatan: 'Optimal (<120 dan <80), Normal (120–129 dan/atau 80–84), Normal Tinggi (130–139 dan/atau 85–89), Hipertensi Derajat 1 (140–159 dan/atau 90–99), Derajat 2 (160–179 dan/atau 100–109), Derajat 3 (≥180 dan/atau ≥110), Hipertensi Sistolik Terisolasi (≥140 dan <90 mmHg). Satu kali pengukuran tidak menetapkan diagnosis hipertensi.'
    },
    {
      parameter: 'SKILAS & AKS (Barthel Index)',
      sumber: 'Keputusan Menteri Kesehatan RI Nomor HK.01.07/MENKES/2015/2023 tentang Petunjuk Teknis Integrasi Pelayanan Kesehatan Primer',
      catatan: 'Skrining Lansia Sederhana (6 domain) dan tingkat kemandirian Aktivitas Kehidupan Sehari-hari (AKS Kategori A, B, C).'
    },
    {
      parameter: 'Indeks Massa Tubuh (IMT)',
      sumber: 'Permenkes RI Nomor 41 Tahun 2014 tentang Pedoman Gizi Seimbang & Direktorat P2PTM Kemenkes RI',
      catatan: 'Kurus berat (<17,0), Kurus ringan (17,0–18,4), Normal (18,5–25,0), Gemuk ringan (25,1–27,0), Obesitas (>27,0 kg/m²).'
    },
    {
      parameter: 'Lingkar Perut, Gula Darah, Kolesterol Total & Asam Urat',
      sumber: 'Direktorat P2PTM Kementerian Kesehatan RI / Juknis Posbindu PTM & PERKENI',
      catatan: 'Lingkar perut normal (L ≤90 cm, P ≤80 cm); GDP normal (<100 mg/dL), pra-diabetes (100–125), curiga diabetes (≥126); GDS normal (<140 mg/dL), waspada (140–199), tinggi (≥200); Kolesterol normal (<200 mg/dL), batas tinggi (200–239), tinggi (≥240); Asam urat normal (L 3,5–7,0 mg/dL; P 2,6–6,0 mg/dL — di luar batas ditandai untuk konfirmasi tenaga kesehatan).'
    },
    {
      parameter: 'Nadi, Suhu, Pernapasan (RR) & SpO2',
      sumber: 'Acuan Klinis Pelayanan Primer Kemenkes RI (PPK FKTP)',
      catatan: 'Nadi 60–100 x/mnt, Suhu 36,5–37,5 °C, RR 12–20 x/mnt, SpO2 95–100%. Nilai di luar rentang rujukan ditandai untuk konfirmasi tenaga kesehatan tanpa membuat diagnosis mandiri.'
    }
  ];

  function examNum(val) {
    if (NS.utils && typeof NS.utils.toExamNum === 'function') {
      return NS.utils.toExamNum(val);
    }
    if (val === '' || val === null || val === undefined) return null;
    const s = String(val).trim();
    if (!s || /^[-–—]+$/.test(s)) return null;
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function calcImt(bb, tbCm) {
    const w = examNum(bb);
    const h = examNum(tbCm);
    if (w === null || h === null) return null;
    const hm = h / 100;
    return Number((w / (hm * hm)).toFixed(1));
  }

  // Berdasarkan KMK RI No. HK.01.07/MENKES/2015/2023 Tabel 22: Klasifikasi Hipertensi pada Dewasa
  function classifyBP(sistolik, diastolik) {
    const s = examNum(sistolik);
    const d = examNum(diastolik);
    if (s === null && d === null) {
      return { status: 'hijau', label: 'Belum Diisi', measured: false, elderlyText: 'Tekanan darah belum diperiksa.' };
    }
    if (s === null || d === null) {
      return {
        status: 'kuning',
        label: 'Belum Lengkap (Konfirmasi Nakes)',
        measured: false,
        elderlyText: 'Pengukuran tekanan darah belum lengkap (sistolik dan diastolik harus keduanya terisi). Konfirmasikan kepada tenaga kesehatan.'
      };
    }

    // Kategori Hipertensi Sistolik Terisolasi: Sistolik >= 140 DAN Diastolik < 90 mmHg
    if (s >= 140 && d < 90) {
      return {
        status: 'merah',
        label: 'HIPERTENSI SISTOLIK TERISOLASI',
        measured: true,
        elderlyText: `Tekanan darah ${s}/${d} mmHg masuk kategori Hipertensi Sistolik Terisolasi (KMK 2015/2023 Tabel 22). Satu kali pengukuran tidak menetapkan diagnosis hipertensi; lakukan pengukuran ulang dan konsultasi ke tenaga kesehatan.`
      };
    }

    const sysRank = s >= 180 ? 5 : s >= 160 ? 4 : s >= 140 ? 3 : s >= 130 ? 2 : s >= 120 ? 1 : 0;
    const diaRank = d >= 110 ? 5 : d >= 100 ? 4 : d >= 90 ? 3 : d >= 85 ? 2 : d >= 80 ? 1 : 0;
    const rank = Math.max(sysRank, diaRank);

    if (rank === 5) {
      return {
        status: 'merah',
        label: 'HIPERTENSI DERAJAT 3',
        measured: true,
        elderlyText: `Tekanan darah ${s}/${d} mmHg masuk kategori Hipertensi Derajat 3 (KMK 2015/2023 Tabel 22). Satu kali pengukuran bukan diagnosis pasti; segera lakukan pengukuran ulang dan pemeriksaan oleh tenaga kesehatan/Puskesmas.`
      };
    }
    if (rank === 4) {
      return {
        status: 'merah',
        label: 'HIPERTENSI DERAJAT 2',
        measured: true,
        elderlyText: `Tekanan darah ${s}/${d} mmHg masuk kategori Hipertensi Derajat 2 (KMK 2015/2023 Tabel 22). Satu kali pengukuran tidak menetapkan diagnosis; lakukan pengukuran ulang dan konsultasi ke tenaga kesehatan.`
      };
    }
    if (rank === 3) {
      return {
        status: 'merah',
        label: 'HIPERTENSI DERAJAT 1',
        measured: true,
        elderlyText: `Tekanan darah ${s}/${d} mmHg masuk kategori Hipertensi Derajat 1 (KMK 2015/2023 Tabel 22). Satu kali pengukuran belum menetapkan diagnosis hipertensi; ulangi pengukuran dan konsultasikan ke tenaga kesehatan.`
      };
    }
    if (rank === 2) {
      return {
        status: 'kuning',
        label: 'NORMAL TINGGI',
        measured: true,
        elderlyText: `Tekanan darah ${s}/${d} mmHg masuk kategori Normal Tinggi (KMK 2015/2023 Tabel 22). Kurangi garam, jaga istirahat, dan pantau ulang secara berkala.`
      };
    }
    if (rank === 1) {
      return {
        status: 'hijau',
        label: 'NORMAL',
        measured: true,
        elderlyText: `Tekanan darah ${s}/${d} mmHg berada pada kategori Normal (KMK 2015/2023 Tabel 22).`
      };
    }
    return {
      status: 'hijau',
      label: 'OPTIMAL',
      measured: true,
      elderlyText: s < 90 || d < 60
        ? `Tekanan darah ${s}/${d} mmHg berada pada kategori Optimal (<120/<80 mmHg, KMK 2015/2023 Tabel 22). Jika terasa pusing atau lemas, konfirmasikan ke tenaga kesehatan.`
        : `Tekanan darah ${s}/${d} mmHg berada pada kategori Optimal (KMK 2015/2023 Tabel 22).`
    };
  }

  function classifyIMT(imtVal) {
    const imt = examNum(imtVal);
    if (imt === null) {
      return { status: 'hijau', label: 'Belum Diisi', measured: false, elderlyText: 'Berat dan tinggi badan belum lengkap.' };
    }
    if (imt > 27.0) {
      return {
        status: 'merah',
        label: 'Obesitas (> 27,0)',
        measured: true,
        elderlyText: `IMT ${imt} kg/m² termasuk kategori Obesitas (Permenkes 41/2014 & P2PTM Kemenkes). Atur pola makan seimbang dan konsultasikan dengan tenaga kesehatan.`
      };
    }
    if (imt > 25.0) {
      return {
        status: 'kuning',
        label: 'Gemuk Ringan (25,1–27,0)',
        measured: true,
        elderlyText: `IMT ${imt} kg/m² termasuk kelebihan berat badan tingkat ringan (Permenkes 41/2014). Jaga porsi makan dan lakukan jalan santai rutin.`
      };
    }
    if (imt < 17.0) {
      return {
        status: 'merah',
        label: 'Kurus Berat (< 17,0) — Konfirmasi Nakes',
        measured: true,
        elderlyText: `IMT ${imt} kg/m² menunjukkan kekurangan berat badan tingkat berat (Permenkes 41/2014). Perlu konfirmasi dan evaluasi gizi oleh tenaga kesehatan.`
      };
    }
    if (imt < 18.5) {
      return {
        status: 'kuning',
        label: 'Kurus Ringan (17,0–18,4)',
        measured: true,
        elderlyText: `IMT ${imt} kg/m² termasuk kekurangan berat badan tingkat ringan (Permenkes 41/2014). Pastikan asupan gizi dan protein harian tercukupi.`
      };
    }
    return {
      status: 'hijau',
      label: 'Normal (18,5–25,0)',
      measured: true,
      elderlyText: `IMT ${imt} kg/m² berada pada rentang Normal (Permenkes 41/2014).`
    };
  }

  function classifyGula(val, jenis = 'GDS') {
    const g = examNum(val);
    if (g === null) {
      return { status: 'hijau', label: 'Belum Diisi', measured: false, elderlyText: 'Gula darah belum diperiksa.' };
    }
    if (g < 70) {
      return {
        status: 'merah',
        label: `Rendah (${jenis} < 70) — Konfirmasi Nakes`,
        measured: true,
        elderlyText: `Kadar gula darah (${jenis}) ${g} mg/dL berada di bawah 70 mg/dL. Segera konfirmasi ke tenaga kesehatan bila disertai lemas, gemetar, atau pusing.`
      };
    }
    if (jenis === 'GDP') {
      if (g >= 126) {
        return {
          status: 'merah',
          label: 'Tinggi (GDP ≥ 126) — Konfirmasi Nakes',
          measured: true,
          elderlyText: `Gula darah puasa ${g} mg/dL berada pada batas tinggi (≥126 mg/dL, Kemenkes P2PTM). Satu kali pemeriksaan bukan diagnosis; konfirmasikan ke tenaga kesehatan.`
        };
      }
      if (g >= 100) {
        return {
          status: 'kuning',
          label: 'Waspada / Pra-Diabetes (GDP 100–125)',
          measured: true,
          elderlyText: `Gula darah puasa ${g} mg/dL berada di rentang 100–125 mg/dL (Kemenkes P2PTM). Kurangi minuman manis, perbanyak serat, dan evaluasi ulang bersama tenaga kesehatan.`
        };
      }
      return {
        status: 'hijau',
        label: 'Normal (GDP 70–99)',
        measured: true,
        elderlyText: `Gula darah puasa ${g} mg/dL dalam batas normal (<100 mg/dL).`
      };
    }

    // GDS (Sewaktu)
    if (g >= 200) {
      return {
        status: 'merah',
        label: 'Tinggi (GDS ≥ 200) — Konfirmasi Nakes',
        measured: true,
        elderlyText: `Gula darah sewaktu ${g} mg/dL berada pada batas tinggi (≥200 mg/dL, Kemenkes P2PTM). Satu kali pemeriksaan bukan diagnosis; konfirmasikan ke tenaga kesehatan.`
      };
    }
    if (g >= 140) {
      return {
        status: 'kuning',
        label: 'Waspada (GDS 140–199) — Konfirmasi Nakes',
        measured: true,
        elderlyText: `Gula darah sewaktu ${g} mg/dL berada di rentang 140–199 mg/dL (Kemenkes P2PTM). Jaga pola makan dan konfirmasikan pemeriksaan lanjutan ke tenaga kesehatan.`
      };
    }
    return {
      status: 'hijau',
      label: 'Normal (GDS < 140)',
      measured: true,
      elderlyText: `Gula darah sewaktu ${g} mg/dL dalam batas aman (<140 mg/dL).`
    };
  }

  function classifyAsamUrat(val, jenisKelamin = 'L') {
    const au = examNum(val);
    if (au === null) {
      return { status: 'hijau', label: 'Belum Diisi', measured: false, elderlyText: 'Asam urat belum diperiksa.' };
    }
    const maxNormal = jenisKelamin === 'P' ? 6.0 : 7.0;
    const minNormal = jenisKelamin === 'P' ? 2.6 : 3.5;

    if (au > maxNormal) {
      return {
        status: 'kuning',
        label: `Di Atas Normal (> ${maxNormal}) — Konfirmasi Nakes`,
        measured: true,
        elderlyText: `Asam urat ${au} mg/dL melebihi rentang rujukan Kemenkes P2PTM (${minNormal}–${maxNormal} mg/dL). Hindari jeroan, emping/melinjo, cukup minum air, dan konfirmasikan ke tenaga kesehatan.`
      };
    }
    if (au < minNormal) {
      return {
        status: 'kuning',
        label: `Di Bawah Normal (< ${minNormal}) — Konfirmasi Nakes`,
        measured: true,
        elderlyText: `Asam urat ${au} mg/dL di bawah rentang rujukan (${minNormal}–${maxNormal} mg/dL). Konfirmasikan hasil ini kepada tenaga kesehatan.`
      };
    }
    return {
      status: 'hijau',
      label: 'Normal',
      measured: true,
      elderlyText: `Asam urat ${au} mg/dL dalam batas normal (${minNormal}–${maxNormal} mg/dL).`
    };
  }

  function classifyKolesterol(val) {
    const k = examNum(val);
    if (k === null) {
      return { status: 'hijau', label: 'Belum Diisi', measured: false, elderlyText: 'Kolesterol belum diperiksa.' };
    }
    if (k >= 240) {
      return {
        status: 'merah',
        label: 'Tinggi (≥ 240) — Konfirmasi Nakes',
        measured: true,
        elderlyText: `Kolesterol total ${k} mg/dL tergolong tinggi (≥240 mg/dL, Kemenkes P2PTM). Kurangi gorengan/santan kental dan konfirmasikan ke tenaga kesehatan.`
      };
    }
    if (k >= 200) {
      return {
        status: 'kuning',
        label: 'Batas Tinggi (200–239)',
        measured: true,
        elderlyText: `Kolesterol total ${k} mg/dL berada pada ambang batas tinggi (200–239 mg/dL, Kemenkes P2PTM). Pilih makanan rebus/kukus dan aktivitas fisik teratur.`
      };
    }
    return {
      status: 'hijau',
      label: 'Normal (< 200)',
      measured: true,
      elderlyText: `Kolesterol total ${k} mg/dL dalam kondisi baik (<200 mg/dL).`
    };
  }

  function classifySpO2(val) {
    const o = examNum(val);
    if (o === null) return { status: 'hijau', label: 'Belum Diisi', measured: false };
    if (o < 95 || o > 100) {
      return { status: 'kuning', label: 'Di Luar Rentang (95–100%) — Konfirmasi Nakes', measured: true };
    }
    return { status: 'hijau', label: 'Normal (95–100%)', measured: true };
  }

  function classifyNadi(val) {
    const n = examNum(val);
    if (n === null) return { status: 'hijau', label: 'Belum Diisi', measured: false };
    if (n < 60 || n > 100) {
      return { status: 'kuning', label: 'Di Luar Rentang (60–100) — Konfirmasi Nakes', measured: true };
    }
    return { status: 'hijau', label: 'Normal (60–100 x/mnt)', measured: true };
  }

  function classifySuhu(val) {
    const t = examNum(val);
    if (t === null) return { status: 'hijau', label: 'Belum Diisi', measured: false };
    if (t < 36.5 || t > 37.5) {
      return { status: 'kuning', label: 'Di Luar Rentang (36,5–37,5 °C) — Konfirmasi Nakes', measured: true };
    }
    return { status: 'hijau', label: 'Normal (36,5–37,5 °C)', measured: true };
  }

  function classifyRR(val) {
    const r = examNum(val);
    if (r === null) return { status: 'hijau', label: 'Belum Diisi', measured: false };
    if (r < 12 || r > 20) {
      return { status: 'kuning', label: 'Di Luar Rentang (12–20) — Konfirmasi Nakes', measured: true };
    }
    return { status: 'hijau', label: 'Normal (12–20 x/mnt)', measured: true };
  }

  function classifyLingkarPerut(val, jenisKelamin = 'L') {
    const lp = examNum(val);
    if (lp === null) {
      return { status: 'hijau', label: 'Belum Diisi', measured: false, elderlyText: 'Lingkar perut belum diukur.' };
    }
    const limit = jenisKelamin === 'P' ? 80 : 90;
    if (lp > limit) {
      return {
        status: 'kuning',
        label: 'Obesitas Sentral',
        measured: true,
        elderlyText: `Lingkar perut ${lp} cm melebihi batas anjuran Kemenkes P2PTM (≤ ${limit} cm). Perbanyak sayur, kurangi gorengan/manis, dan lakukan aktivitas fisik rutin.`
      };
    }
    return {
      status: 'hijau',
      label: 'Normal',
      measured: true,
      elderlyText: `Lingkar perut ${lp} cm berada dalam batas aman (≤ ${limit} cm).`
    };
  }

  const SKILAS_DOMAINS = [
    { key: 'kognitif', label: 'Penurunan Kognitif (Orientasi & 3 Kata)' },
    { key: 'mobilisasi', label: 'Keterbatasan Mobilisasi (Tes Bangkit Kursi)' },
    { key: 'malnutrisi', label: 'Risiko Malnutrisi / Nafsu Makan Turun' },
    { key: 'penglihatan', label: 'Gangguan Penglihatan' },
    { key: 'pendengaran', label: 'Gangguan Pendengaran' },
    { key: 'depresi', label: 'Gejala Depresi / Sedih Berkepanjangan (GDS-4)' }
  ];

  function classifyAKS(aksLevel) {
    if (!aksLevel) {
      return { status: 'hijau', label: 'Belum Dilakukan', kategori: '-', measured: false, desc: 'Skrining kemandirian AKS belum dilakukan.' };
    }
    const map = {
      mandiri: { status: 'hijau', label: 'Mandiri (AKS A)', kategori: 'A', measured: true, desc: 'Mampu melakukan aktivitas harian secara mandiri (skor 20).' },
      ringan: { status: 'kuning', label: 'Ketergantungan Ringan (AKS B)', kategori: 'B', measured: true, desc: 'Memerlukan sedikit bantuan pada aktivitas tertentu (skor 12–19).' },
      sedang: { status: 'kuning', label: 'Ketergantungan Sedang (AKS B)', kategori: 'B', measured: true, desc: 'Memerlukan pendampingan keluarga secara rutin (skor 9–11).' },
      berat: { status: 'merah', label: 'Ketergantungan Berat (AKS C)', kategori: 'C', measured: true, desc: 'Perlu pendampingan intensif & kunjungan rumah petugas (skor 5–8).' },
      total: { status: 'merah', label: 'Ketergantungan Total (AKS C)', kategori: 'C', measured: true, desc: 'Memerlukan perawatan jangka panjang & rujukan Puskesmas (skor 0–4).' }
    };
    return map[aksLevel] || { status: 'hijau', label: 'Belum Dilakukan', kategori: '-', measured: false, desc: 'Skrining kemandirian AKS belum dilakukan.' };
  }

  function evaluateKemenkesScreening(skrining = {}) {
    const skil = skrining.skilas || {};
    const positifList = SKILAS_DOMAINS.filter((d) => Boolean(skil[d.key]));
    const aksRes = classifyAKS(skrining.aksLevel || '');

    if (positifList.length === 0 && !aksRes.measured) {
      return {
        status: 'hijau',
        label: 'Belum Dilakukan',
        measured: false,
        positifCount: 0,
        positifDomains: [],
        aks: aksRes
      };
    }

    let status = aksRes.status;
    if (positifList.length >= 2 && STATUS_RANK[status] < STATUS_RANK.merah) {
      status = 'merah';
    } else if (positifList.length === 1 && STATUS_RANK[status] < STATUS_RANK.kuning) {
      status = 'kuning';
    }

    const label = positifList.length === 0 && aksRes.kategori === 'A'
      ? 'Skrining Kemenkes Baik'
      : positifList.length >= 2 || aksRes.kategori === 'C'
        ? `Perlu Rujukan P3G (${positifList.length} Temuan SKILAS)`
        : `Pemantauan SKILAS (${positifList.length} Temuan)`;

    return {
      status,
      label,
      measured: true,
      positifCount: positifList.length,
      positifDomains: positifList.map((d) => d.label),
      aks: aksRes
    };
  }

  function evaluateExam(examInput, jenisKelamin = 'L') {
    const ttv = examInput.ttv || {};
    const antro = examInput.antropometri || {};
    const lab = examInput.lab || {};

    const bb = examNum(antro.bb);
    const tb = examNum(antro.tb);
    const imt = (bb !== null && tb !== null) ? calcImt(bb, tb) : examNum(antro.imt);

    const bp = classifyBP(ttv.sistolik, ttv.diastolik);
    const nadi = classifyNadi(ttv.nadi);
    const suhu = classifySuhu(ttv.suhu);
    const rr = classifyRR(ttv.rr);
    const spo2 = classifySpO2(ttv.spo2);
    const imtRes = classifyIMT(imt);
    const lingkarPerutRes = classifyLingkarPerut(antro.lingkarPerut, jenisKelamin);
    const gula = classifyGula(lab.gulaDarah, lab.jenisGula || 'GDS');
    const asamUrat = classifyAsamUrat(lab.asamUrat, jenisKelamin);
    const kolesterol = classifyKolesterol(lab.kolesterol);
    const kemenkes = examInput.skriningKemenkes
      ? evaluateKemenkesScreening(examInput.skriningKemenkes)
      : null;

    const measuredCount = [
      bp.measured, nadi.measured, suhu.measured, rr.measured, spo2.measured,
      imtRes.measured, lingkarPerutRes.measured,
      gula.measured, asamUrat.measured, kolesterol.measured,
      Boolean(kemenkes && kemenkes.measured)
    ].filter(Boolean).length;

    const statusList = [
      bp.status, nadi.status, suhu.status, rr.status, spo2.status,
      imtRes.status, lingkarPerutRes.status,
      gula.status, asamUrat.status, kolesterol.status,
      kemenkes ? kemenkes.status : 'hijau'
    ];
    let overallStatus = 'hijau';
    for (const s of statusList) {
      if (STATUS_RANK[s] > STATUS_RANK[overallStatus]) {
        overallStatus = s;
      }
    }

    const temuan = [];
    const anjuranDiet = [];

    if (bp.status !== 'hijau') {
      temuan.push(`Tekanan Darah (${bp.label})`);
      if (bp.measured) {
        anjuranDiet.push('Kurangi garam/makanan asin (< 1 sdt per hari), kelola stres, dan konfirmasikan pengukuran ulang ke tenaga kesehatan.');
      }
    }
    if (nadi.status !== 'hijau') temuan.push(`Denyut Nadi (${nadi.label})`);
    if (suhu.status !== 'hijau') temuan.push(`Suhu Tubuh (${suhu.label})`);
    if (rr.status !== 'hijau') temuan.push(`Pernapasan (${rr.label})`);
    if (spo2.status !== 'hijau') temuan.push(`SpO2 (${spo2.label})`);
    if (gula.status !== 'hijau') {
      temuan.push(`Gula Darah (${gula.label})`);
      anjuranDiet.push('Batasi gula pasir, kue manis, dan atur porsi karbohidrat sesuai anjuran tenaga kesehatan.');
    }
    if (asamUrat.status !== 'hijau') {
      temuan.push(`Asam Urat (${asamUrat.label})`);
      anjuranDiet.push('Hindari jeroan, emping, kaldu daging pekat; minum air putih cukup dan konfirmasikan ke tenaga kesehatan.');
    }
    if (kolesterol.status !== 'hijau') {
      temuan.push(`Kolesterol (${kolesterol.label})`);
      anjuranDiet.push('Kurangi gorengan, kulit ayam, dan santan kental; konsumsi buah & sayur serta konfirmasikan ke tenaga kesehatan.');
    }
    if (imtRes.status !== 'hijau' || lingkarPerutRes.status !== 'hijau') {
      if (imtRes.status !== 'hijau') temuan.push(`IMT (${imtRes.label})`);
      if (lingkarPerutRes.status !== 'hijau') temuan.push('Lingkar Perut (Obesitas Sentral)');
      anjuranDiet.push('Terapkan pola makan Isi Piringku dan lakukan aktivitas fisik ringan teratur sesuai kemampuan.');
    }
    if (kemenkes && kemenkes.status !== 'hijau') {
      temuan.push(`SKILAS/AKS (${kemenkes.label})`);
      anjuranDiet.push('Lakukan stimulasi kognitif, latihan keseimbangan, dan pendampingan keluarga sesuai arahan Puskesmas.');
    }
    if (anjuranDiet.length === 0) {
      anjuranDiet.push('Pertahankan pola makan gizi seimbang Isi Piringku, minum air cukup, dan rutin hadir di Posbindu.');
    }

    const overallLabel = measuredCount === 0 ? 'Belum Ada Pengukuran' : STATUS_LABEL[overallStatus];

    const ringkasanKlinis = measuredCount === 0
      ? 'Belum ada parameter pemeriksaan yang diisi.'
      : temuan.length > 0
        ? `Terdeteksi perhatian pada: ${temuan.join(', ')}. Hasil skrining bukan diagnosis medis; konfirmasikan ke tenaga kesehatan.`
        : 'Parameter yang diperiksa berada dalam batas normal/optimal sesuai pedoman Kemenkes RI.';

    const rekomendasiTindakLanjut = overallStatus === 'merah'
      ? {
          perluTindakLanjut: true,
          prioritas: 'tinggi',
          jenis: 'rujukan',
          judul: `Tindak Lanjut Risiko Tinggi: ${temuan.join(', ')}`,
          deskripsi: `${ringkasanKlinis} Disarankan pengukuran ulang dan konsultasi/rujukan ke Puskesmas.`
        }
      : overallStatus === 'kuning'
        ? {
            perluTindakLanjut: true,
            prioritas: 'sedang',
            jenis: 'edukasi',
            judul: `Pemantauan & Konfirmasi: ${temuan.join(', ')}`,
            deskripsi: `${ringkasanKlinis} Berikan edukasi pola hidup sehat dan jadwalkan konfirmasi tenaga kesehatan/evaluasi ulang.`
          }
        : {
            perluTindakLanjut: false,
            prioritas: 'sedang',
            jenis: 'kontrol_ulang',
            judul: 'Kontrol Rutin Posbindu',
            deskripsi: 'Pertahankan gaya hidup sehat dan lakukan skrining rutin bulan depan.'
          };

    return {
      imt,
      measuredCount,
      overallStatus,
      overallLabel,
      statusPerParam: {
        tekananDarah: bp,
        nadi,
        suhu,
        rr,
        spo2,
        imt: imtRes,
        lingkarPerut: lingkarPerutRes,
        gulaDarah: gula,
        asamUrat,
        kolesterol
      },
      kemenkes,
      ringkasanKlinis,
      anjuranDiet,
      rekomendasiTindakLanjut
    };
  }

  function normalizeExam(exam, jenisKelamin = 'L') {
    if (!exam) return exam;
    const ttv = {
      sistolik: examNum(exam.ttv?.sistolik),
      diastolik: examNum(exam.ttv?.diastolik),
      nadi: examNum(exam.ttv?.nadi),
      suhu: examNum(exam.ttv?.suhu),
      rr: examNum(exam.ttv?.rr),
      spo2: examNum(exam.ttv?.spo2)
    };
    const bb = examNum(exam.antropometri?.bb);
    const tb = examNum(exam.antropometri?.tb);
    const imt = (bb !== null && tb !== null) ? calcImt(bb, tb) : examNum(exam.antropometri?.imt);
    const antropometri = {
      bb,
      tb,
      lingkarPerut: examNum(exam.antropometri?.lingkarPerut),
      imt
    };
    const lab = {
      jenisGula: exam.lab?.jenisGula || 'GDS',
      gulaDarah: examNum(exam.lab?.gulaDarah),
      asamUrat: examNum(exam.lab?.asamUrat),
      kolesterol: examNum(exam.lab?.kolesterol)
    };
    const normalizedInput = {
      ...exam,
      ttv,
      antropometri,
      lab
    };
    const evalRes = evaluateExam(normalizedInput, jenisKelamin);
    return {
      ...normalizedInput,
      klasifikasi: evalRes,
      statusRisiko: evalRes.overallStatus
    };
  }

  const FOOD_CATALOG = [
    { id: 'nasi_merah', nama: 'Nasi Merah / Ubi / Oatmeal', kategori: 'karbo', tag: 'sehat', skor: 14, info: 'Karbohidrat berserat baik untuk gula darah.' },
    { id: 'nasi_putih', nama: 'Nasi Putih Porsi Sedang', kategori: 'karbo', tag: 'netral', skor: 8, info: 'Cukup energi, padukan dengan sayur.' },
    { id: 'sayur_hijau', nama: 'Sayur Bayam / Brokoli / Sop Sayur', kategori: 'sayur', tag: 'sehat', skor: 20, info: 'Kaya serat, vitamin & mineral sesuai Isi Piringku.' },
    { id: 'buah_segar', nama: 'Buah Pepaya / Pisang / Apel', kategori: 'buah', tag: 'sehat', skor: 18, info: 'Sumber serat & kalium alami.' },
    { id: 'lauk_sehat', nama: 'Ikan Kukus / Tempe / Tahu / Telur Rebus', kategori: 'protein', tag: 'sehat', skor: 20, info: 'Protein rendah lemak jenuh untuk massa otot lansia.' },
    { id: 'air_putih', nama: 'Air Putih / Teh Tawar Hangat', kategori: 'minum', tag: 'sehat', skor: 12, info: 'Membantu hidrasi dan fungsi ginjal.' },
    { id: 'gorengan', nama: 'Gorengan / Kerupuk / Kulit Ayam', kategori: 'lemak', tag: 'kurang', skor: -18, warnKey: 'kolesterol', info: 'Tinggi lemak jenuh, dapat menaikkan kolesterol.' },
    { id: 'santan_kental', nama: 'Gulai / Rendang / Santan Kental', kategori: 'lemak', tag: 'kurang', skor: -16, warnKey: 'kolesterol', info: 'Perlu dibatasi untuk menjaga jantung & kolesterol.' },
    { id: 'makanan_asin', nama: 'Ikan Asin / Acar Asin / Mi Instan', kategori: 'natrium', tag: 'kurang', skor: -20, warnKey: 'hipertensi', info: 'Tinggi natrium/garam, berisiko menaikkan tekanan darah.' },
    { id: 'minuman_manis', nama: 'Teh Manis / Sirup / Kue Manis', kategori: 'gula', tag: 'kurang', skor: -18, warnKey: 'gula', info: 'Gula tambahan cepat menaikkan gula darah.' },
    { id: 'tinggi_purin', nama: 'Jeroan / Emping Melinjo / Kaldu Pekat', kategori: 'purin', tag: 'kurang', skor: -20, warnKey: 'asamUrat', info: 'Tinggi purin, memicu nyeri sendi & asam urat.' }
  ];

  function evaluateDailyDiet(items = [], riwayatPenyakit = []) {
    if (!Array.isArray(items) || items.length === 0) {
      return {
        status: 'kurang',
        label: 'Belum Ada Catatan Makanan',
        skor: 0,
        ringkasan: 'Silakan masukkan makanan dan minuman yang Anda konsumsi hari ini.',
        saran: ['Isi piring dengan sayur, lauk sehat (ikan/tempe/tahu), buah segar, dan air putih.']
      };
    }

    let skor = 45;
    let sehatCount = 0;
    let kurangCount = 0;
    const hasSayur = items.some((i) => i.kategori === 'sayur');
    const hasProtein = items.some((i) => i.kategori === 'protein');
    const hasBuah = items.some((i) => i.kategori === 'buah');
    const saranSet = new Set();
    const riwayatLower = (riwayatPenyakit || []).join(' ').toLowerCase();

    items.forEach((item) => {
      const ref = FOOD_CATALOG.find((c) => c.id === item.catalogId);
      const tag = item.tag || ref?.tag || 'netral';
      const delta = ref ? ref.skor : (tag === 'sehat' ? 14 : tag === 'kurang' ? -16 : 6);
      skor += delta;
      if (tag === 'sehat') sehatCount += 1;
      if (tag === 'kurang') {
        kurangCount += 1;
        if (ref?.info) saranSet.add(ref.info);
        if (ref?.warnKey === 'hipertensi' && riwayatLower.includes('hipertensi')) {
          skor -= 6;
          saranSet.add('Anda memiliki riwayat Hipertensi: hindari makanan asin dan mi instan.');
        }
        if (ref?.warnKey === 'gula' && riwayatLower.includes('diabetes')) {
          skor -= 6;
          saranSet.add('Anda memiliki riwayat Diabetes: ganti minuman manis dengan air putih.');
        }
        if (ref?.warnKey === 'asamUrat' && riwayatLower.includes('asam urat')) {
          skor -= 6;
          saranSet.add('Anda memiliki riwayat Asam Urat: hindari jeroan dan emping.');
        }
      }
    });

    if (hasSayur && hasProtein) skor += 10;
    if (hasBuah) skor += 5;
    if (!hasSayur) saranSet.add('Tambahkan minimal 1 porsi sayur hijau/rebus hari ini (pedoman Isi Piringku Kemenkes).');
    if (!hasProtein) saranSet.add('Lengkapi protein sehat seperti ikan, tahu, tempe, atau telur rebus.');
    if (!hasBuah) saranSet.add('Konsumsi buah segar seperti pepaya atau pisang sebagai selingan sehat.');

    skor = Math.max(0, Math.min(100, skor));

    let status = 'sehat';
    let label = 'Pola Makan Sehat';
    if (kurangCount >= 2 || skor < 55) {
      status = 'kurang';
      label = 'Kurang Sehat';
    } else if (kurangCount === 1 || skor < 75 || !hasSayur) {
      status = 'cukup';
      label = 'Cukup / Perlu Perbaikan';
    }

    const ringkasan = `Tercatat ${items.length} asupan (${sehatCount} pilihan sehat, ${kurangCount} perlu dibatasi) dengan skor gizi ${skor}/100.`;
    return {
      status,
      label,
      skor,
      sehatCount,
      kurangCount,
      ringkasan,
      saran: Array.from(saranSet)
    };
  }

  const HOME_SAFETY_ITEMS = [
    { key: 'km_keset', area: 'Kamar Mandi', title: 'Ada keset karet anti-slip di kamar mandi', tip: 'Pasang keset anti-selip agar lantai basah tidak membuat terpeleset.' },
    { key: 'km_pegangan', area: 'Kamar Mandi', title: 'Tersedia pegangan tangan (handrail) di dinding toilet/mandi', tip: 'Tambahkan pegangan kokoh untuk membantu berdiri dan duduk dengan aman.' },
    { key: 'km_kering', area: 'Kamar Mandi', title: 'Lantai kamar mandi bersih, tidak berlumut & cepat kering', tip: 'Bersihkan lantai secara rutin agar tidak licin.' },
    { key: 'kt_jalur', area: 'Kamar & Ruang Jalan', title: 'Jalur jalan bebas kabel, barang berserakan, atau karpet terlipat', tip: 'Rapikan kabel dan singkirkan benda kecil dari jalur jalan harian.' },
    { key: 'kt_kasur', area: 'Kamar & Ruang Jalan', title: 'Tinggi tempat tidur nyaman (kaki menapak lantai saat duduk)', tip: 'Sesuaikan tinggi kasur agar mudah bangun tanpa pusing atau tergelincir.' },
    { key: 'kt_alas', area: 'Kamar & Ruang Jalan', title: 'Menggunakan sandal rumah dengan sol tidak licin', tip: 'Hindari sandal berbahan licin atau kaus kaki saja di lantai keramik.' },
    { key: 'pc_terang', area: 'Pencahayaan & Tangga', title: 'Lampu ruangan & lorong menuju kamar mandi cukup terang', tip: 'Gunakan lampu LED terang di area jalan utama lansia.' },
    { key: 'pc_malam', area: 'Pencahayaan & Tangga', title: 'Ada lampu tidur / saklar mudah dijangkau dari tempat tidur', tip: 'Pasang lampu tidur redup agar tidak berjalan dalam gelap di malam hari.' },
    { key: 'pc_tangga', area: 'Pencahayaan & Tangga', title: 'Tangga/undakan memiliki pegangan kokoh & penanda tepi', tip: 'Beri selotip warna kontras di tepi undakan agar mudah terlihat.' },
    { key: 'dp_kompor', area: 'Dapur & Obat', title: 'Area kompor & selang gas diperiksa aman tanpa benda mudah terbakar', tip: 'Pastikan sirkulasi dapur baik dan matikan kompor segera setelah memasak.' },
    { key: 'dp_obat', area: 'Dapur & Obat', title: 'Obat-obatan tersusun rapi dengan label nama & jadwal jelas', tip: 'Pisahkan obat luar dan obat minum dengan tulisan ukuran besar.' },
    { key: 'dp_darurat', area: 'Dapur & Obat', title: 'Nomor telepon keluarga, kader & Puskesmas tertempel mudah dilihat', tip: 'Tempel daftar nomor darurat di dekat telepon atau pintu kamar.' }
  ];

  function evaluateHomeSafety(checklist = {}) {
    const total = HOME_SAFETY_ITEMS.length;
    const safeItems = HOME_SAFETY_ITEMS.filter((item) => Boolean(checklist[item.key]));
    const unsafeItems = HOME_SAFETY_ITEMS.filter((item) => !checklist[item.key]);
    const skor = Math.round((safeItems.length / total) * 100);

    let status = 'hijau';
    let label = 'Rumah Aman Lansia';
    if (skor < 60) {
      status = 'merah';
      label = 'Rawan Jatuh — Segera Perbaiki';
    } else if (skor < 85) {
      status = 'kuning';
      label = 'Cukup Aman — Perlu Perbaikan';
    }

    return {
      status,
      label,
      skor,
      amanCount: safeItems.length,
      total,
      perluPerbaikan: unsafeItems
    };
  }

  // Pemetaan aktivitas & dukungan perawatan diri berdasarkan konsep SC-CII versi Bahasa Indonesia
  const SCCII_MAINTENANCE_ITEMS = [
    { key: 'tidur', scItem: 1, icon: '😴', title: 'Menjaga pola tidur dan istirahat yang cukup', desc: 'Tidur cukup 6–8 jam sehari agar badan segar dan tekanan darah stabil.' },
    { key: 'bersih', scItem: 2, icon: '🧼', title: 'Menghindari penyakit melalui kebiasaan hidup bersih dan sehat', desc: 'Cuci tangan pakai sabun, jaga kebersihan rumah, dan pakai alas kaki bersih.' },
    { key: 'aktivitas', scItem: 3, icon: '🚶', title: 'Melakukan aktivitas fisik secara teratur', desc: 'Jalan santai, gerak sendi, atau senam ringan sesuai kemampuan tubuh.' },
    { key: 'makan', scItem: 4, icon: '🥗', title: 'Menjaga pola makan dan menghindari makanan tertentu sesuai anjuran kesehatan', desc: 'Perbanyak sayur dan buah, kurangi garam, gula, santan kental, dan gorengan.' },
    { key: 'periksa', scItem: 5, icon: '🩺', title: 'Mengikuti jadwal pemeriksaan kesehatan rutin', desc: 'Rutin periksa ke Posyandu Lansia atau Puskesmas sesuai jadwal.' },
    { key: 'obat', scItem: 6, icon: '💊', title: 'Mengonsumsi obat sesuai resep dan dosis yang ditentukan', desc: 'Minum obat teratur tepat waktu tanpa mengubah takaran sendiri.' },
    { key: 'stres', scItem: 7, icon: '🌿', title: 'Melakukan aktivitas untuk mengurangi stres', desc: 'Beribadah, tarik napas tenang, berbincang dengan keluarga, atau mendengarkan musik.' }
  ];

  const SCCII_MONITORING_ITEMS = [
    { key: 'pantau_rutin', scItem: 8, title: 'Memantau kondisi kesehatan secara rutin', desc: 'Memerhatikan kondisi tubuh, tekanan darah, atau berat badan secara berkala.' },
    { key: 'efek_obat', scItem: 9, title: 'Memperhatikan efek samping obat', desc: 'Mencatat bila muncul rasa tidak nyaman, pusing, atau mual setelah minum obat.' },
    { key: 'perubahan_fisik', scItem: 10, title: 'Mengenali perubahan kondisi fisik atau perasaan', desc: 'Menyadari sejak awal perubahan pada tubuh, nafsu makan, atau suasana hati.' },
    { key: 'kelelahan', scItem: 11, title: 'Memperhatikan perubahan tingkat kelelahan saat beraktivitas', desc: 'Mengamati apakah lebih cepat lelah dibanding hari biasanya.' },
    { key: 'amati_gejala', scItem: 12, title: 'Mengamati gejala yang muncul', desc: 'Mengenali gejala seperti pusing, nyeri, sesak, atau gangguan tidur.' },
    { key: 'catat_keluhan', scItem: 12, title: 'Mencatat keluhan atau perubahan kesehatan', desc: 'Menuliskan keluhan yang dirasakan agar dapat dipantau bersama petugas.' }
  ];

  const SCCII_MANAGEMENT_ITEMS = [
    { key: 'atur_makan', scItem: 13, title: 'Menyesuaikan makanan atau minuman untuk membantu mengurangi gejala sesuai anjuran', desc: 'Misalnya minum air putih cukup dan menghindari makanan asin/manis saat gejala muncul.' },
    { key: 'atur_aktivitas', scItem: 14, title: 'Mengatur aktivitas, misalnya mengurangi aktivitas berat atau beristirahat', desc: 'Berhenti sejenak dan duduk/berbaring nyaman ketika badan lelah atau pusing.' },
    { key: 'minum_obat_instruksi', scItem: 15, title: 'Menggunakan obat sesuai instruksi tenaga kesehatan', desc: 'Tetap mengikuti aturan pakai dari dokter atau petugas kesehatan (jangan ubah dosis sendiri).' },
    { key: 'sampaikan_keluhan', scItem: 16, title: 'Menyampaikan keluhan kepada petugas kesehatan', desc: 'Menceritakan keluhan yang dirasakan kepada kader, perawat, atau dokter.' },
    { key: 'hubungi_petugas', scItem: 17, title: 'Menghubungi petugas kesehatan untuk meminta arahan', desc: 'Mengirim konsultasi atau menghubungi kontak petugas untuk arahan perawatan.' },
    { key: 'evaluasi_tindakan', scItem: 18, title: 'Mengevaluasi apakah tindakan atau pengobatan yang dilakukan membantu memperbaiki kondisi', desc: 'Menilai apakah badan terasa lebih baik setelah beristirahat atau menjalani anjuran.' }
  ];

  const SCCII_CONFIDENCE_ITEMS = [
    { key: 'conf_stabil', scItem: 19, title: 'Keyakinan menjaga kondisi kesehatan tetap stabil', tip: 'Mulai dari langkah kecil setiap hari seperti tidur cukup, makan seimbang, dan minum air putih.', reminder: 'Setiap kebiasaan baik hari ini menjaga kesehatan Anda besok.' },
    { key: 'conf_obat', scItem: 20, title: 'Keyakinan mengikuti anjuran pengobatan', tip: 'Letakkan obat di tempat yang mudah terlihat dan pasang pengingat jam minum obat.', reminder: 'Minum obat teratur membantu tubuh tetap nyaman.' },
    { key: 'conf_tahan_obat', scItem: 21, title: 'Keyakinan mempertahankan pengobatan meskipun mengalami kesulitan', tip: 'Jika lupa atau merasa bosan, mintalah dukungan keluarga atau sampaikan ke petugas kesehatan.', reminder: 'Anda tidak sendiri; keluarga dan petugas siap mendampingi.' },
    { key: 'conf_pantau', scItem: 22, title: 'Keyakinan melakukan pemantauan kesehatan secara rutin', tip: 'Luangkan 2 menit setiap hari untuk menanyakan pada diri sendiri bagaimana rasa badan hari ini.', reminder: 'Memantau diri setiap hari membantu mencegah keluhan berat.' },
    { key: 'conf_kenali', scItem: 23, title: 'Keyakinan mengenali perubahan kondisi kesehatan', tip: 'Perhatikan tanda kecil seperti pusing ringan, kurang tidur, atau lebih cepat lelah.', reminder: 'Mengenali gejala lebih awal membuat penanganan lebih mudah.' },
    { key: 'conf_nilai', scItem: 24, title: 'Keyakinan menilai pentingnya gejala', tip: 'Catat tingkat keluhan (ringan, sedang, atau berat) agar tahu kapan cukup istirahat dan kapan perlu bertanya ke petugas.', reminder: 'Keluhan yang menetap atau memburuk perlu segera dikonsultasikan.' },
    { key: 'conf_tindakan', scItem: 25, title: 'Keyakinan melakukan tindakan untuk meringankan gejala', tip: 'Saat gejala ringan muncul, atur napas, beristirahat, dan hindari aktivitas berat.', reminder: 'Langkah sederhana seperti istirahat cukup sangat membantu pemulihan.' },
    { key: 'conf_bantuan', scItem: 26, title: 'Keyakinan mencari bantuan kesehatan ketika diperlukan', tip: 'Gunakan menu Konsultasi Kesehatan atau tombol WhatsApp/Telepon kader bila merasa ragu atau khawatir.', reminder: 'Bertanya kepada petugas kesehatan adalah langkah yang bijak.' },
    { key: 'conf_evaluasi', scItem: 27, title: 'Keyakinan mengevaluasi manfaat pengobatan', tip: 'Perhatikan apakah keluhan berkurang setelah mengikuti arahan pengobatan dan sampaikan hasilnya saat kontrol.', reminder: 'Ceritakan perkembangan Anda kepada petugas agar perawatan makin tepat.' }
  ];

  const DAILY_COMPLAINTS = [
    'Pusing', 'Sakit kepala', 'Nyeri', 'Lemas', 'Mudah lelah', 'Sesak', 'Gangguan tidur', 'Tidak ada keluhan'
  ];

  const DAILY_ACTIVITIES_DISTURBED = [
    'Tidur', 'Makan', 'Berjalan', 'Beraktivitas', 'Tidak ada'
  ];

  const DAILY_ACTIONS_TAKEN = [
    'Beristirahat',
    'Menyesuaikan aktivitas',
    'Mengikuti anjuran pengobatan',
    'Menghubungi petugas kesehatan',
    'Tindakan lainnya'
  ];

  const SEVERITY_SCORE = { tidak_ada: 0, ringan: 1, sedang: 2, berat: 3 };

  function summarizeWeeklyEvaluations(evals = []) {
    const today = NS.utils.todayISO();
    const minDate = NS.utils.addDaysISO(-6);
    const weekly = evals.filter((e) => (e.tanggal || '') >= minDate && (e.tanggal || '') <= today);
    const baik = weekly.filter((e) => e.kondisi === 'baik').length;
    const cukup = weekly.filter((e) => e.kondisi === 'cukup_baik').length;
    const kurang = weekly.filter((e) => e.kondisi === 'kurang_baik').length;
    const memburuk = weekly.filter((e) => e.perubahan === 'memburuk').length;
    const membaik = weekly.filter((e) => e.perubahan === 'membaik').length;
    const keluhanCounts = {};
    weekly.forEach((e) => {
      (e.keluhan || []).forEach((k) => {
        if (k && k !== 'Tidak ada keluhan') {
          keluhanCounts[k] = (keluhanCounts[k] || 0) + 1;
        }
      });
    });
    const topKeluhan = Object.entries(keluhanCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => `${name} (${count}x)`);
    return {
      total: weekly.length,
      baik,
      cukup,
      kurang,
      memburuk,
      membaik,
      topKeluhan
    };
  }

  function buildRekapDataset({
    lansiaList = [],
    exams = [],
    filterFrom = '',
    filterTo = '',
    filterLansiaId = 'ALL',
    filterPos = 'ALL',
    filterRisk = 'ALL'
  } = {}) {
    const lansiaMap = Object.fromEntries(lansiaList.map((l) => [l.id, l]));
    const activeLansia = lansiaList
      .filter((l) => l.statusAktif !== false)
      .filter((l) => {
        if (filterLansiaId !== 'ALL' && l.id !== filterLansiaId) return false;
        if (filterPos !== 'ALL' && (l.posbindu || '-') !== filterPos) return false;
        return true;
      })
      .sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));

    const scopedIds = new Set(activeLansia.map((l) => l.id));
    const normalizedExams = exams
      .filter((ex) => ex && scopedIds.has(ex.lansiaId))
      .map((ex) => normalizeExam(ex, lansiaMap[ex.lansiaId]?.jenisKelamin));

    const inPeriod = (tgl) => {
      const d = String(tgl || '').slice(0, 10);
      if (filterFrom && d < filterFrom) return false;
      if (filterTo && d > filterTo) return false;
      return true;
    };

    const filteredExams = normalizedExams
      .filter((ex) => {
        if (!inPeriod(ex.tanggal)) return false;
        if (filterRisk !== 'ALL' && ex.statusRisiko !== filterRisk) return false;
        return true;
      })
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

    const examsByLansia = {};
    filteredExams.forEach((ex) => {
      if (!examsByLansia[ex.lansiaId]) examsByLansia[ex.lansiaId] = [];
      examsByLansia[ex.lansiaId].push(ex);
    });

    const allExamsByLansia = {};
    normalizedExams
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
      .forEach((ex) => {
        if (!allExamsByLansia[ex.lansiaId]) allExamsByLansia[ex.lansiaId] = [];
        allExamsByLansia[ex.lansiaId].push(ex);
      });

    const identityOf = (l) => {
      const usia = NS.utils?.resolveAge ? NS.utils.resolveAge(l) : (l.usia || NS.utils.calcAge(l.tanggalLahir));
      const ttl = NS.utils?.formatTTL ? NS.utils.formatTTL(l.tempatLahir, l.tanggalLahir) : (l.tanggalLahir || '-');
      const jkCode = (l.jenisKelamin === 'L' || l.jenisKelamin === 'P') ? l.jenisKelamin : '-';
      const jkLabel = NS.utils?.formatGender ? NS.utils.formatGender(l.jenisKelamin) : (jkCode === 'L' ? 'Laki-laki' : jkCode === 'P' ? 'Perempuan' : '-');
      return {
        lansiaId: l.id,
        lansiaNama: String(l.nama || '').trim() || '-',
        tempatLahir: String(l.tempatLahir || '').trim() || '-',
        tanggalLahir: l.tanggalLahir ? String(l.tanggalLahir).slice(0, 10) : '-',
        ttl,
        usia,
        jenisKelamin: jkCode,
        jenisKelaminLabel: jkLabel,
        alamat: String(l.alamat || '').trim() || '-',
        posbindu: String(l.posbindu || '').trim() || '-',
        noHp: String(l.noHp || '').trim() || '-',
        riwayatPenyakit: (Array.isArray(l.riwayatPenyakit) && l.riwayatPenyakit.length > 0) ? l.riwayatPenyakit.join(', ') : '-',
        alergi: String(l.alergi || '').trim() || '-'
      };
    };

    const makeExamRow = (l, ex, totalRiwayat) => {
      const idn = identityOf(l);
      if (!ex) {
        return {
          ...idn,
          id: `no_exam_${l.id}`,
          hasExam: false,
          totalRiwayat,
          tanggal: '-',
          petugasNama: '-',
          sistolik: '-',
          diastolik: '-',
          nadi: '-',
          suhu: '-',
          rr: '-',
          spo2: '-',
          bb: '-',
          tb: '-',
          imt: '-',
          lingkarPerut: '-',
          jenisGula: '-',
          gulaDarah: '-',
          asamUrat: '-',
          kolesterol: '-',
          skilasLabel: '-',
          keluhan: '-',
          catatanPetugas: '-',
          statusRisiko: 'belum',
          overallLabel: 'Belum Diperiksa',
          ringkasanKlinis: 'Belum ada pemeriksaan kesehatan'
        };
      }
      const gulaVal = NS.utils.toExamNum(ex.lab?.gulaDarah);
      return {
        ...idn,
        id: ex.id,
        hasExam: true,
        totalRiwayat,
        tanggal: ex.tanggal || '-',
        petugasNama: String(ex.petugasNama || '').trim() || '-',
        sistolik: ex.ttv?.sistolik ?? '-',
        diastolik: ex.ttv?.diastolik ?? '-',
        nadi: ex.ttv?.nadi ?? '-',
        suhu: ex.ttv?.suhu ?? '-',
        rr: ex.ttv?.rr ?? '-',
        spo2: ex.ttv?.spo2 ?? '-',
        bb: ex.antropometri?.bb ?? '-',
        tb: ex.antropometri?.tb ?? '-',
        imt: ex.antropometri?.imt ?? '-',
        lingkarPerut: ex.antropometri?.lingkarPerut ?? '-',
        jenisGula: gulaVal !== null ? (ex.lab?.jenisGula || 'GDS') : '-',
        gulaDarah: gulaVal ?? '-',
        asamUrat: ex.lab?.asamUrat ?? '-',
        kolesterol: ex.lab?.kolesterol ?? '-',
        skilasLabel: ex.klasifikasi?.kemenkes?.measured ? `${ex.klasifikasi.kemenkes.aks?.label || '-'} / ${ex.klasifikasi.kemenkes.label}` : '-',
        keluhan: String(ex.keluhan || '').trim() || '-',
        catatanPetugas: String(ex.catatanPetugas || '').trim() || '-',
        statusRisiko: ex.statusRisiko || 'hijau',
        overallLabel: ex.klasifikasi?.overallLabel || ex.statusRisiko || '-',
        ringkasanKlinis: ex.klasifikasi?.ringkasanKlinis || '-'
      };
    };

    const rows = [];
    const lansiaSummaries = [];

    activeLansia.forEach((l) => {
      const allLansiaExams = allExamsByLansia[l.id] || [];
      const matchingExams = examsByLansia[l.id] || [];
      const idn = identityOf(l);
      const latestAny = allLansiaExams[0] || null;
      const latestMatching = matchingExams[0] || null;

      lansiaSummaries.push({
        ...idn,
        totalPemeriksaan: allLansiaExams.length,
        tanggalTerakhir: latestAny?.tanggal || '-',
        petugasTerakhir: String(latestAny?.petugasNama || l.updatedBy || l.createdBy || '').trim() || '-',
        statusTerakhir: latestAny ? (latestAny.klasifikasi?.overallLabel || latestAny.statusRisiko) : 'Belum Diperiksa',
        statusRisiko: latestAny ? latestAny.statusRisiko : 'belum',
        latestExamRow: makeExamRow(l, latestMatching || latestAny, allLansiaExams.length),
        riwayatRingkas: allLansiaExams.length === 0
          ? '-'
          : allLansiaExams.map((e) => {
              const td = NS.utils.formatBP(e.ttv?.sistolik, e.ttv?.diastolik, { withUnit: false });
              const ptg = e.petugasNama ? ` (${e.petugasNama})` : '';
              return `${NS.utils.formatDateID(e.tanggal)}: TD ${td}${ptg}`;
            }).join('; ')
      });

      if (matchingExams.length > 0) {
        matchingExams.forEach((ex) => {
          rows.push(makeExamRow(l, ex, allLansiaExams.length));
        });
      } else if (filterRisk === 'ALL' && !filterFrom && !filterTo) {
        rows.push(makeExamRow(l, null, 0));
      }
    });

    // Urutkan baris pemeriksaan terbaru di atas, lalu lansia yang belum diperiksa di bawah urut abjad
    rows.sort((a, b) => {
      if (a.hasExam !== b.hasExam) return a.hasExam ? -1 : 1;
      if (a.hasExam && b.hasExam) {
        const cmpDate = String(b.tanggal || '').localeCompare(String(a.tanggal || ''));
        if (cmpDate !== 0) return cmpDate;
      }
      return String(a.lansiaNama || '').localeCompare(String(b.lansiaNama || ''));
    });

    const examRows = rows.filter((r) => r.hasExam);
    const stats = {
      totalLansia: activeLansia.length,
      sudahDiperiksa: lansiaSummaries.filter((s) => s.totalPemeriksaan > 0).length,
      belumDiperiksa: lansiaSummaries.filter((s) => s.totalPemeriksaan === 0).length,
      total: rows.length,
      totalPemeriksaan: examRows.length,
      hijau: examRows.filter((r) => r.statusRisiko === 'hijau').length,
      kuning: examRows.filter((r) => r.statusRisiko === 'kuning').length,
      merah: examRows.filter((r) => r.statusRisiko === 'merah').length
    };

    return {
      activeLansia,
      lansiaMap,
      normalizedExams,
      filteredExams,
      rows,
      lansiaSummaries,
      stats
    };
  }

  NS.clinical = {
    PEDOMAN_RUJUKAN,
    STATUS_LABEL,
    SKILAS_DOMAINS,
    FOOD_CATALOG,
    HOME_SAFETY_ITEMS,
    SCCII_MAINTENANCE_ITEMS,
    SCCII_MONITORING_ITEMS,
    SCCII_MANAGEMENT_ITEMS,
    SCCII_CONFIDENCE_ITEMS,
    DAILY_COMPLAINTS,
    DAILY_ACTIVITIES_DISTURBED,
    DAILY_ACTIONS_TAKEN,
    SEVERITY_SCORE,
    summarizeWeeklyEvaluations,
    buildRekapDataset,
    calcImt,
    classifyBP,
    classifyIMT,
    classifyLingkarPerut,
    classifyGula,
    classifyAsamUrat,
    classifyKolesterol,
    classifySpO2,
    classifyNadi,
    classifySuhu,
    classifyRR,
    classifyAKS,
    evaluateKemenkesScreening,
    evaluateExam,
    normalizeExam,
    evaluateDailyDiet,
    evaluateHomeSafety
  };
})();
