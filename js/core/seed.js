(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});
  const REAL_CLEANUP_KEY = 'silansia_real_mode_v1';
  const DELETED_BUILTIN_EDU_KEY = 'silansia_deleted_builtin_edu_v1';

  function getDeletedBuiltinIds() {
    try {
      const raw = localStorage.getItem(DELETED_BUILTIN_EDU_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  function markBuiltinDeleted(id) {
    if (!id) return;
    try {
      const set = new Set(getDeletedBuiltinIds());
      set.add(id);
      localStorage.setItem(DELETED_BUILTIN_EDU_KEY, JSON.stringify(Array.from(set)));
    } catch (_e) {}
  }

  const LEGACY_DEMO_IDS = {
    users_petugas: ['ptg_1', 'ptg_2'],
    lansia_profiles: ['lns_1', 'lns_2', 'lns_3', 'lns_4', 'lns_5', 'lns_6'],
    jadwal_posbindu: ['jdw_1', 'jdw_2', 'jdw_3'],
    pemeriksaan: ['exm_1', 'exm_2', 'exm_3', 'exm_4', 'exm_5', 'exm_6', 'exm_7'],
    tindak_lanjut: ['tl_1', 'tl_2', 'tl_3'],
    medications: ['med_1', 'med_2', 'med_3'],
    cognitive_scores: ['cog_1', 'cog_2', 'cog_3'],
    home_safety: ['hs_lns_1']
  };

  const EDU_CATEGORIES = [
    'Pola makan sehat bagi lansia',
    'Aktivitas fisik dan olahraga ringan',
    'Kepatuhan minum obat',
    'Pencegahan penyakit dan menjaga kesehatan',
    'Pengelolaan stres dan kesehatan mental',
    'Mengenali gejala dan perubahan kondisi kesehatan',
    'Pengendalian hipertensi',
    'Pemeriksaan kesehatan rutin',
    'Perawatan diri lansia'
  ];

  async function buildSeedData() {

    const edukasiMedia = [
      {
        id: 'edu_v2',
        tipe: 'video',
        judul: 'Pengendalian Hipertensi (PATUH & Kurangi Garam) — Standar Kemenkes RI',
        kategori: 'Pengendalian hipertensi',
        sumberStandar: 'Standar Kemenkes RI (P2PTM & PATUH)',
        durasi: '01:37',
        deskripsi: 'Panduan sederhana Kemenkes RI untuk mengontrol tekanan darah: batasi garam maksimal 1 sendok teh/hari, patuh minum obat, perbanyak buah & sayur, dan kelola stres.',
        sumber: 'builtin',
        urlOrPreset: 'edukasi_hipertensi',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Periksa tekanan darah secara rutin di Posbindu dan minum obat sesuai anjuran petugas kesehatan.',
          '2. Kurangi makanan asin seperti ikan asin, acar, dan mi instan. Garam cukup satu sendok teh per hari.',
          '3. Perbanyak makan buah pisang, pepaya, dan sayur hijau segar setiap hari.',
          '4. Luangkan waktu lima belas menit setiap hari untuk duduk santai, tarik napas pelan, dan beristirahat cukup.'
        ],
        langkahDetail: [
          {
            animKey: 'ht_periksa',
            judulLangkah: 'Rutin Cek Tensi & Minum Obat',
            hitungan: 'Patuhi Jadwal Obat',
            layarTeks: 'Periksa tekanan darah secara rutin dan minum obat setiap hari sesuai anjuran petugas.',
            narasi: 'Bapak dan Ibu, mari kita jaga tekanan darah agar tetap normal dan jantung tetap sehat. Pertama, periksakan tekanan darah secara rutin di Posbindu atau Puskesmas. Bila mendapat obat darah tinggi dari dokter, minumlah teratur setiap hari meskipun badan sudah terasa enak.',
            audioUrl: 'assets/audio/edu/edu_v2_0.mp3',
            audioDur: 22.32,
            jedaDetik: 5
          },
          {
            animKey: 'ht_garam',
            judulLangkah: 'Batasi Garam Maksimal 1 Sendok Teh',
            hitungan: 'Maksimal 1 Sdt / Hari',
            layarTeks: 'Garam cukup 1 sendok teh sehari. Kurangi ikan asin, kerupuk asin, acar, dan mi instan.',
            narasi: 'Kedua, kurangi rasa asin pada makanan. Dalam satu hari, batas garam cukup satu sendok teh kecil saja. Sebaiknya hindari makanan yang terlalu asin seperti ikan asin, mi instan, acar, dan camilan gurih kemasan agar tensi tidak cepat naik.',
            audioUrl: 'assets/audio/edu/edu_v2_1.mp3',
            audioDur: 21.26,
            jedaDetik: 5
          },
          {
            animKey: 'ht_buah',
            judulLangkah: 'Perbanyak Buah & Sayur Segar',
            hitungan: 'Setiap Hari',
            layarTeks: 'Makan buah pisang, pepaya, semangka, dan sayur hijau segar untuk membantu menjaga tensi.',
            narasi: 'Ketiga, perbanyak makan sayur hijau segar dan buah-buahan seperti pisang dan pepaya setiap hari. Sayur dan buah membantu pembuluh darah tetap lentur dan menjaga tekanan darah tetap stabil.',
            audioUrl: 'assets/audio/edu/edu_v2_2.mp3',
            audioDur: 15.53,
            jedaDetik: 5
          },
          {
            animKey: 'ht_tenang',
            judulLangkah: 'Hati Tenang & Tidur Cukup',
            hitungan: '15 Menit Santai / Hari',
            layarTeks: 'Luangkan 15 menit sehari untuk duduk santai, tarik napas pelan, dan tidur malam yang cukup.',
            narasi: 'Keempat, jaga ketenangan pikiran. Luangkan waktu lima belas menit setiap hari untuk duduk santai, menarik napas pelan, beribadah, atau mendengarkan musik tenang. Tidur malam yang cukup juga membuat tekanan darah lebih terkendali.',
            audioUrl: 'assets/audio/edu/edu_v2_3.mp3',
            audioDur: 18.70,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v3',
        tipe: 'video',
        judul: 'Pola Makan Sehat Isi Piringku Lansia — Standar Kemenkes RI',
        kategori: 'Pola makan sehat bagi lansia',
        sumberStandar: 'Standar Kemenkes RI (Isi Piringku Lansia)',
        durasi: '01:35',
        deskripsi: 'Panduan Isi Piringku Kemenkes RI untuk lansia: 1/2 piring sayur dan buah, 1/4 makanan pokok, 1/4 lauk berprotein, serta minum 6-8 gelas air putih.',
        sumber: 'builtin',
        urlOrPreset: 'gizi_lansia',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Isi setengah piring dengan sayur hijau atau sayur bening serta buah segar yang tidak terlalu manis.',
          '2. Isi seperempat piring dengan nasi secukupnya, nasi merah, atau ubi rebus.',
          '3. Isi seperempat piring dengan lauk sehat seperti ikan kukus, tahu, tempe, atau telur rebus.',
          '4. Kurangi gorengan, santan kental, jeroan, dan teh manis; minum air putih enam sampai delapan gelas sehari.'
        ],
        langkahDetail: [
          {
            animKey: 'gizi_sayur_buah',
            judulLangkah: 'Setengah Piring: Sayur & Buah',
            hitungan: '1/2 Bagian Piring',
            layarTeks: 'Isi setengah piring dengan sayur bening, sayur hijau, dan buah segar yang tidak terlalu manis.',
            narasi: 'Bapak dan Ibu, mari mengenal panduan Isi Piringku agar gula darah, kolesterol, dan asam urat tetap terjaga. Pertama, isi setengah bagian piring makan kita dengan sayuran segar seperti bayam atau capcay, ditambah potongan buah segar seperti pepaya atau apel.',
            audioUrl: 'assets/audio/edu/edu_v3_0.mp3',
            audioDur: 22.20,
            jedaDetik: 5
          },
          {
            animKey: 'gizi_karbo',
            judulLangkah: 'Seperempat Piring: Makanan Pokok',
            hitungan: '1/4 Bagian Piring',
            layarTeks: 'Isi seperempat piring dengan nasi secukupnya, nasi merah, jagung, atau ubi rebus.',
            narasi: 'Kedua, isi seperempat piring dengan makanan pokok sumber tenaga. Cukup satu porsi kecil nasi putih, atau lebih baik lagi nasi merah, kentang rebus, dan ubi rebus agar gula darah tidak melonjak.',
            audioUrl: 'assets/audio/edu/edu_v3_1.mp3',
            audioDur: 15.74,
            jedaDetik: 5
          },
          {
            animKey: 'gizi_lauk',
            judulLangkah: 'Seperempat Piring: Lauk Sehat',
            hitungan: '1/4 Bagian Piring',
            layarTeks: 'Isi seperempat piring dengan ikan kukus, tahu, tempe, atau telur rebus tanpa banyak minyak.',
            narasi: 'Ketiga, isi seperempat piring sisanya dengan lauk sehat pembangun otot, seperti ikan kukus atau pepes, tahu, tempe, dan putih telur rebus. Hindari jeroan seperti hati, ampela, dan usus agar asam urat dan kolesterol tetap aman.',
            audioUrl: 'assets/audio/edu/edu_v3_2.mp3',
            audioDur: 20.74,
            jedaDetik: 5
          },
          {
            animKey: 'gizi_air',
            judulLangkah: 'Air Putih 6–8 Gelas & Kurangi Gorengan',
            hitungan: '6–8 Gelas Air / Hari',
            layarTeks: 'Minum air putih 6 sampai 8 gelas sehari. Kurangi gorengan, santan kental, dan minuman manis.',
            narasi: 'Keempat, biasakan minum air putih enam sampai delapan gelas sehari sedikit demi sedikit. Kurangi gorengan, santan kental, dan teh manis agar tubuh selalu segar, pencernaan lancar, dan jantung tetap sehat.',
            audioUrl: 'assets/audio/edu/edu_v3_3.mp3',
            audioDur: 17.62,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v4',
        tipe: 'video',
        judul: 'Pencegahan Jatuh & Hidup Bersih Sehat di Rumah — Standar Kemenkes RI',
        kategori: 'Pencegahan penyakit dan menjaga kesehatan',
        sumberStandar: 'Standar Kemenkes RI (Keamanan Rumah & PHBS)',
        durasi: '01:26',
        deskripsi: 'Langkah praktis sesuai panduan Kemenkes RI menjaga kamar mandi anti-licin, penerangan malam, lantai bebas kabel, dan kebiasaan hidup bersih agar terhindar dari penyakit dan cedera.',
        sumber: 'builtin',
        urlOrPreset: 'cegah_jatuh',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Pasang keset karet yang tidak licin dan pasang pegangan tangan di dinding kamar mandi.',
          '2. Nyalakan lampu yang terang di kamar tidur dan lorong menuju kamar mandi saat malam hari.',
          '3. Rapikan kabel atau barang di lantai agar jalan selalu lapang dan tidak tersandung.',
          '4. Pakai sandal rumah yang alasnya kesat, dan saat bangun tidur duduk sebentar sebelum berdiri.'
        ],
        langkahDetail: [
          {
            animKey: 'aman_mandi',
            judulLangkah: 'Kamar Mandi Aman & Anti-Licin',
            hitungan: 'Cegah Terpeleset',
            layarTeks: 'Pasang keset karet anti-licin dan pegangan tangan yang kuat di dinding kamar mandi.',
            narasi: 'Bapak dan Ibu, menjaga keselamatan di rumah sangat penting supaya tidak mudah terpeleset atau jatuh. Pertama, di kamar mandi, gunakan keset karet yang tidak licin dan pasang pegangan tangan di dinding agar mudah berpegangan saat berdiri.',
            audioUrl: 'assets/audio/edu/edu_v4_0.mp3',
            audioDur: 18.74,
            jedaDetik: 5
          },
          {
            animKey: 'aman_lampu',
            judulLangkah: 'Lampu Terang di Malam Hari',
            hitungan: 'Penerangan Cukup',
            layarTeks: 'Nyalakan lampu terang di kamar tidur dan lorong menuju kamar mandi saat malam hari.',
            narasi: 'Kedua, pastikan penerangan rumah selalu terang. Nyalakan lampu kamar atau lampu lorong menuju kamar mandi saat malam hari, sehingga jalan terlihat jelas dan aman ketika bangun di malam hari.',
            audioUrl: 'assets/audio/edu/edu_v4_1.mp3',
            audioDur: 14.98,
            jedaDetik: 5
          },
          {
            animKey: 'aman_lantai',
            judulLangkah: 'Lantai Rapi Tanpa Kabel & Barang',
            hitungan: 'Jalur Jalan Lapang',
            layarTeks: 'Singkirkan kabel listrik, karpet terlipat, atau barang di lantai agar tidak tersandung.',
            narasi: 'Ketiga, perhatikan jalur berjalan di dalam rumah. Rapikan kabel listrik, mainan, atau ujung karpet yang terlipat agar tidak membuat kaki tersandung saat berjalan.',
            audioUrl: 'assets/audio/edu/edu_v4_2.mp3',
            audioDur: 13.58,
            jedaDetik: 5
          },
          {
            animKey: 'aman_berdiri',
            judulLangkah: 'Sandal Kesat & Bangun Pelan',
            hitungan: 'Duduk Dulu 30 Detik',
            layarTeks: 'Pakai sandal beralas kesat. Saat bangun tidur, duduklah sebentar di tepi ranjang sebelum berdiri.',
            narasi: 'Keempat, gunakan sandal rumah yang alasnya kesat dan pas di kaki. Dan yang paling penting, saat bangun dari tidur atau dari duduk lama, duduklah sebentar sekitar setengah menit sebelum berdiri, supaya kepala tidak terasa pusing atau berkunang-kunang.',
            audioUrl: 'assets/audio/edu/edu_v4_3.mp3',
            audioDur: 19.78,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v5',
        tipe: 'video',
        judul: 'Kepatuhan Minum Obat Teratur & Aman — Standar Kemenkes RI',
        kategori: 'Kepatuhan minum obat',
        sumberStandar: 'Standar Kemenkes RI (Gema Cermat & PATUH)',
        durasi: '01:12',
        deskripsi: 'Panduan sederhana sesuai prinsip Gema Cermat & PATUH Kemenkes RI untuk minum obat tepat waktu dan tidak mengubah dosis secara mandiri.',
        sumber: 'builtin',
        urlOrPreset: 'patuh_obat',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Minum obat setiap hari pada jam yang sama sesuai resep dokter.',
          '2. Gunakan kotak obat harian atau catatan jadwal agar tidak lupa.',
          '3. Jangan menghentikan atau mengubah takaran obat sendiri walau badan sudah terasa enak.',
          '4. Perhatikan jika ada keluhan setelah minum obat dan segera tanyakan ke petugas kesehatan.'
        ],
        langkahDetail: [
          {
            animKey: 'ht_periksa',
            judulLangkah: 'Minum Obat Tepat Waktu Setiap Hari',
            hitungan: 'Pagi • Siang • Malam',
            layarTeks: 'Minum obat rutin pada jam yang sama setiap hari sesuai aturan dokter atau petugas kesehatan.',
            narasi: 'Bapak dan Ibu, menjaga kepatuhan minum obat sangat penting agar kesehatan tetap terkendali. Minumlah obat pada jam yang sama setiap hari sesuai aturan pakai.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'aman_berdiri',
            judulLangkah: 'Simpan Obat dengan Label Besar & Rapi',
            hitungan: 'Cek Nama & Takaran',
            layarTeks: 'Pisahkan obat pagi, siang, dan malam di tempat kering dengan tulisan yang jelas.',
            narasi: 'Simpan obat di tempat yang mudah dilihat, rapi, dan beri tanda waktu minum obat agar tidak tertukar atau terlewat.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          },
          {
            animKey: 'ht_tenang',
            judulLangkah: 'Jangan Ubah Takaran Obat Sendiri',
            hitungan: 'Ikuti Resep Dokter',
            layarTeks: 'Tetap lanjutkan obat sesuai anjuran meski badan terasa nyaman. Konsultasikan jika ada keluhan.',
            narasi: 'Jangan menambah, mengurangi, atau menghentikan obat sendiri tanpa arahan dokter atau petugas kesehatan.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          },
          {
            animKey: 'gizi_air',
            judulLangkah: 'Minum dengan Air Putih & Catat Keluhan',
            hitungan: 'Air Putih Bersih',
            layarTeks: 'Minum obat dengan air putih dan catat jika muncul rasa pusing, mual, atau keluhan lain.',
            narasi: 'Minumlah obat dengan air putih yang cukup. Jika ada rasa tidak nyaman setelah minum obat, catat di menu Pemantauan dan hubungi petugas.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v6',
        tipe: 'video',
        judul: 'Kelola Stres & Kesehatan Jiwa Lansia — Standar Kemenkes RI',
        kategori: 'Pengelolaan stres dan kesehatan mental',
        sumberStandar: 'Standar Kemenkes RI (CERDIK & Kesehatan Jiwa Lansia)',
        durasi: '01:08',
        deskripsi: 'Panduan sederhana sesuai anjuran Kemenkes RI: teknik napas tenang, menjaga silaturahmi, aktivitas menggembirakan, dan tidur cukup 6-8 jam.',
        sumber: 'builtin',
        urlOrPreset: 'kelola_stres',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Duduk santai dan tarik napas perlahan saat hati terasa gelisah atau tegang.',
          '2. Tetap menjalin silaturahmi dengan keluarga, tetangga, atau teman Posyandu.',
          '3. Lakukan kegiatan yang disukai seperti berkebun, membaca, atau mendengarkan musik tenang.',
          '4. Jaga waktu tidur malam yang teratur agar pikiran segar kembali.'
        ],
        langkahDetail: [
          {
            animKey: 'senam_napas',
            judulLangkah: 'Latihan Napas Tenang 4 Hitungan',
            hitungan: 'Tarik 4 Dtk • Hembus 4 Dtk',
            layarTeks: 'Duduk nyaman, tarik napas pelan lewat hidung, lalu hembuskan pelan lewat mulut.',
            narasi: 'Saat pikiran terasa tegang atau cemas, duduklah dengan santai. Tarik napas dalam pelan-pelan dan hembuskan perlahan agar hati menjadi tenang.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'ht_tenang',
            judulLangkah: 'Berbagi Cerita & Beribadah Tenang',
            hitungan: 'Jaga Silaturahmi',
            layarTeks: 'Luangkan waktu berbincang dengan keluarga atau mengikuti kegiatan ringan yang menyenangkan.',
            narasi: 'Berbagi cerita dengan anak, cucu, tetangga, atau petugas kesehatan membantu meringankan beban pikiran.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          },
          {
            animKey: 'senam_tepuk',
            judulLangkah: 'Aktivitas Ringan yang Menggembirakan',
            hitungan: 'Senyum & Rileks',
            layarTeks: 'Lakukan hobi ringan seperti merawat tanaman, berjalan pagi, atau mendengarkan musik tenang.',
            narasi: 'Lakukan kegiatan ringan yang Bapak dan Ibu sukai setiap hari supaya suasana hati tetap gembira.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          },
          {
            animKey: 'aman_lampu',
            judulLangkah: 'Tidur Malam Teratur & Nyaman',
            hitungan: '6–8 Jam Setiap Malam',
            layarTeks: 'Atur suasana kamar tidur tenang dan nyaman agar tidur malam lebih nyenyak.',
            narasi: 'Tidur yang cukup dan berkualitas membuat tubuh kembali segar serta membantu menjaga tekanan darah tetap stabil.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v7',
        tipe: 'video',
        judul: 'Mengenali Gejala & Tanda Bahaya Lansia — Standar Kemenkes RI',
        kategori: 'Mengenali gejala dan perubahan kondisi kesehatan',
        sumberStandar: 'Standar Kemenkes RI (SKILAS & Deteksi Dini)',
        durasi: '01:12',
        deskripsi: 'Panduan sederhana sesuai deteksi dini Kemenkes RI untuk mengenali pusing, mudah lelah, gangguan tidur, serta tanda kegawatdaruratan yang harus segera ditangani.',
        sumber: 'builtin',
        urlOrPreset: 'kenali_gejala',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Amati perubahan tubuh sehari-hari seperti pusing, sakit kepala, cepat lelah, atau susah tidur.',
          '2. Catat keluhan di Evaluasi Kesehatan Harian agar terlihat apakah membaik atau memburuk.',
          '3. Jangan tunda menghubungi petugas kesehatan jika keluhan menetap atau memberat.',
          '4. Jika muncul nyeri dada hebat, sesak berat, atau lemas mendadak, segera ke IGD/Puskesmas.'
        ],
        langkahDetail: [
          {
            animKey: 'rom_leher',
            judulLangkah: 'Perhatikan Pusing, Nyeri & Mudah Lelah',
            hitungan: 'Cek Diri Setiap Hari',
            layarTeks: 'Kenali sejak awal bila muncul pusing, pegal tidak biasa, sesak, atau tubuh terasa lemas.',
            narasi: 'Bapak dan Ibu perlu memperhatikan sinyal dari tubuh setiap hari, seperti pusing, sakit kepala, nyeri, atau rasa mudah lelah.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'ht_periksa',
            judulLangkah: 'Catat Keluhan di Evaluasi Harian',
            hitungan: 'Ringan • Sedang • Berat',
            layarTeks: 'Catat tingkat keluhan dan apakah membaik atau memburuk di menu Evaluasi Kesehatan Harian.',
            narasi: 'Catatkan keluhan pada menu Evaluasi Kesehatan Harian agar petugas dapat ikut memantau perkembangan kondisi Bapak dan Ibu.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'ht_tenang',
            judulLangkah: 'Istirahat & Hubungi Petugas Bila Menetap',
            hitungan: 'Minta Arahan Petugas',
            layarTeks: 'Kurangi aktivitas berat dan gunakan menu Konsultasi Kesehatan bila keluhan tidak membaik.',
            narasi: 'Jika keluhan terasa mengganggu atau tidak membaik setelah beristirahat, segera hubungi kader atau petugas kesehatan.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          },
          {
            animKey: 'aman_berdiri',
            judulLangkah: 'Kenali Tanda Darurat Medis',
            hitungan: 'Segera Cari Pertolongan',
            layarTeks: 'Nyeri dada hebat, sesak napas berat, atau pingsan harus segera dibawa ke IGD atau Puskesmas.',
            narasi: 'Apabila mengalami nyeri dada hebat, sesak napas berat, atau bicara pelo mendadak, segera minta bantuan keluarga ke fasilitas kesehatan terdekat.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v8',
        tipe: 'video',
        judul: 'Pemeriksaan Kesehatan Rutin di Posyandu Lansia — Standar Kemenkes RI',
        kategori: 'Pemeriksaan kesehatan rutin',
        sumberStandar: 'Standar Kemenkes RI (Posyandu ILP & Cek Rutin)',
        durasi: '01:08',
        deskripsi: 'Panduan cek kesehatan berkala (CERDIK & Posyandu Lansia Kemenkes RI): rutin ukur tekanan darah, timbang berat badan, dan pantau grafik hasil periksa.',
        sumber: 'builtin',
        urlOrPreset: 'periksa_rutin',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Hadir secara rutin sesuai jadwal Posyandu atau Posbindu Lansia.',
          '2. Periksa tekanan darah, berat badan, dan pemeriksaan lain bila tersedia.',
          '3. Tanyakan hasil pemeriksaan dan simpan grafiknya untuk memantau perkembangan.',
          '4. Ikuti anjuran tindak lanjut yang diberikan kader dan tenaga kesehatan.'
        ],
        langkahDetail: [
          {
            animKey: 'ht_periksa',
            judulLangkah: 'Cek Tekanan Darah Secara Berkala',
            hitungan: 'Minimal 1 Kali Sebulan',
            layarTeks: 'Pemeriksaan rutin membantu mendeteksi kenaikan tekanan darah lebih awal sebelum timbul keluhan.',
            narasi: 'Memeriksa tekanan darah secara rutin di Posyandu Lansia membantu mengetahui kondisi tubuh sejak dini meski tidak ada keluhan.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'gizi_lauk',
            judulLangkah: 'Timbang Berat Badan & Cek Gizi',
            hitungan: 'Pantau Berat Ideal',
            layarTeks: 'Menimbang berat badan secara rutin membantu menilai kecukupan gizi lansia.',
            narasi: 'Penimbangan berat badan rutin di Posyandu membantu memantau apakah berat badan tetap stabil atau turun drastis.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          },
          {
            animKey: 'senam_jalan',
            judulLangkah: 'Pantau Grafik Hasil Pemeriksaan',
            hitungan: 'Lihat Riwayat di SILANSIA',
            layarTeks: 'Hasil yang dicatat petugas langsung muncul sebagai grafik di menu Grafik Kesehatan Anda.',
            narasi: 'Setiap hasil yang dicatat petugas Posyandu langsung tersimpan dan dapat dilihat kembali di menu Grafik Kesehatan.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          },
          {
            animKey: 'ht_tenang',
            judulLangkah: 'Konsultasi Hasil dengan Petugas',
            hitungan: 'Tanyakan Jika Ragu',
            layarTeks: 'Diskusikan hasil pemeriksaan dengan kader atau petugas kesehatan untuk langkah perawatan terbaik.',
            narasi: 'Selalu diskusikan hasil pemeriksaan Anda dengan petugas kesehatan agar mendapat arahan yang tepat.',
            audioUrl: null,
            audioDur: 12,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v9',
        tipe: 'video',
        judul: 'Panduan Perawatan Diri Lansia di Rumah — Standar Kemenkes RI',
        kategori: 'Perawatan diri lansia',
        sumberStandar: 'Standar Kemenkes RI (Lansia Sehat & Mandiri)',
        durasi: '01:12',
        deskripsi: 'Panduan sederhana Kemenkes RI tentang 4 langkah merawat diri: menjaga kebiasaan sehat, memantau kondisi badan, bertindak aman saat ada keluhan, dan menjaga semangat diri.',
        sumber: 'builtin',
        urlOrPreset: 'perawatan_diri',
        audioSelesaiUrl: 'assets/audio/edu/selesai.mp3',
        panduanTeks: [
          '1. Pemeliharaan diri: tidur cukup, makan sehat, gerak badan teratur, dan minum obat sesuai resep.',
          '2. Pemantauan diri: amati perubahan tubuh, efek samping obat, dan catat keluhan.',
          '3. Pengelolaan diri: atur istirahat, sesuaikan makanan sehat, dan hubungi petugas bila ada keluhan.',
          '4. Keyakinan diri: percaya bahwa langkah kecil setiap hari menjaga tubuh tetap bugar.'
        ],
        langkahDetail: [
          {
            animKey: 'gizi_sayur_buah',
            judulLangkah: '1. Pemeliharaan Perawatan Diri',
            hitungan: 'Kebiasaan Sehat Rutin',
            layarTeks: 'Jaga pola tidur, kebersihan diri, makan sesuai anjuran, olahraga ringan, dan minum obat teratur.',
            narasi: 'Perawatan diri dimulai dari kebiasaan rutin: tidur cukup, hidup bersih, makan sehat, aktif bergerak, dan minum obat sesuai resep.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'rom_bahu',
            judulLangkah: '2. Pemantauan Kondisi Tubuh',
            hitungan: 'Amati Perubahan & Gejala',
            layarTeks: 'Perhatikan tingkat kelelahan, efek samping obat, dan catat perubahan kondisi yang dirasakan.',
            narasi: 'Kedua, pantau tubuh secara rutin. Perhatikan bila mudah lelah, ada efek samping obat, atau gejala baru yang muncul.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'ht_garam',
            judulLangkah: '3. Pengelolaan Saat Ada Keluhan',
            hitungan: 'Tindakan Tepat & Aman',
            layarTeks: 'Atur aktivitas dan istirahat, sesuaikan makanan sesuai anjuran, dan sampaikan keluhan ke petugas.',
            narasi: 'Ketiga, saat muncul keluhan, kurangi aktivitas berat, beristirahat, ikuti anjuran kesehatan, dan hubungi petugas untuk arahan.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          },
          {
            animKey: 'senam_pendinginan',
            judulLangkah: '4. Jaga Keyakinan & Semangat Diri',
            hitungan: 'Anda Pasti Bisa!',
            layarTeks: 'Yakini kemampuan diri untuk merawat kesehatan dan jangan ragu meminta bantuan saat dibutuhkan.',
            narasi: 'Keempat, bangun rasa percaya diri. Setiap langkah perawatan diri yang Bapak dan Ibu lakukan sangat berarti bagi kesehatan.',
            audioUrl: null,
            audioDur: 13,
            jedaDetik: 4
          }
        ]
      },
      {
        id: 'edu_v10',
        tipe: 'video',
        judul: 'Senam CERDIK — Panduan Aktivitas Fisik & Gaya Hidup Sehat Lansia',
        kategori: 'Aktivitas fisik dan olahraga ringan',
        sumberStandar: 'Dinas Kesehatan & Kemenkes RI (Gerakan CERDIK)',
        durasi: 'Video YouTube',
        deskripsi: 'Video panduan Senam CERDIK (Cek kesehatan rutin, Enyahkan asap rokok, Rajin aktivitas fisik, Diet seimbang, Istirahat cukup, Kelola stres) untuk menjaga kebugaran dan kesehatan lansia.',
        sumber: 'url',
        isBuiltin: true,
        urlOrPreset: 'https://youtu.be/WLvFRY9nFzo?si=wgLiuexONvt6qyPy',
        panduanTeks: [
          '1. Lakukan pemanasan ringan sebelum mengikuti gerakan Senam CERDIK.',
          '2. Ikuti gerakan sesuai kemampuan tubuh tanpa memaksakan diri.',
          '3. Terapkan perilaku CERDIK setiap hari: Cek kesehatan rutin, Enyahkan asap rokok, Rajin aktivitas fisik, Diet seimbang, Istirahat cukup, dan Kelola stres.'
        ]
      },
      {
        id: 'edu_m1',
        tipe: 'musik',
        judul: 'Alunan Pentatonik Nusantara Tenang',
        kategori: 'Musik Relaksasi',
        durasi: 'Kontinu',
        deskripsi: 'Melodi pentatonik lembut yang membantu menurunkan ketegangan dan menenangkan detak jantung.',
        sumber: 'builtin',
        urlOrPreset: 'pentatonik',
        panduanTeks: ['Duduk bersandar nyaman, pejamkan mata sejenak, dan nikmati alunan nada lembut.']
      },
      {
        id: 'edu_m2',
        tipe: 'musik',
        judul: 'Suara Ombak & Angin Pantai Sore',
        kategori: 'Terapi Alam',
        durasi: 'Kontinu',
        deskripsi: 'Suara alam menenangkan untuk membantu mengatasi sulit tidur dan rasa cemas.',
        sumber: 'builtin',
        urlOrPreset: 'ombak',
        panduanTeks: ['Cocok diputar menjelang istirahat siang atau sebelum tidur malam.']
      },
      {
        id: 'edu_m3',
        tipe: 'musik',
        judul: 'Harmoni Piano & Pad Tidur Nyenyak',
        kategori: 'Relaksasi Tidur',
        durasi: 'Kontinu',
        deskripsi: 'Akord hangat berfrekuensi rendah yang mendukung kualitas tidur lebih nyenyak.',
        sumber: 'builtin',
        urlOrPreset: 'harmoni',
        panduanTeks: ['Atur volume secukupnya dan atur pengatur waktu tidur bila diperlukan.']
      },
      {
        id: 'edu_m4',
        tipe: 'musik',
        judul: 'Panduan Irama Napas Relaksasi 4-7-8',
        kategori: 'Terapi Pernapasan',
        durasi: 'Kontinu',
        deskripsi: 'Nada penuntun lembut untuk latihan pernapasan perlahan guna menstabilkan tekanan darah.',
        sumber: 'builtin',
        urlOrPreset: 'napas',
        panduanTeks: ['Tarik napas saat nada naik, tahan sebentar, lalu hembuskan perlahan saat nada turun.']
      }
    ];

    return {
      edukasi_media: edukasiMedia
    };
  }

  async function cleanLegacyDemoSeed() {
    if (localStorage.getItem(REAL_CLEANUP_KEY) === '1') return;

    for (const [store, ids] of Object.entries(LEGACY_DEMO_IDS)) {
      for (const id of ids) {
        try { await NS.db.remove(store, id); } catch (_e) {}
      }
    }

    // Hapus catatan harian demo lns_1 yang memakai awalan sc_lns_1_ atau food_lns_1_
    try {
      const scRows = await NS.db.getAll('self_care_logs');
      for (const r of scRows) {
        if (String(r.id || '').startsWith('sc_lns_1_') || r.lansiaId === 'lns_1') {
          await NS.db.remove('self_care_logs', r.id);
        }
      }
      const foodRows = await NS.db.getAll('food_logs');
      for (const r of foodRows) {
        if (String(r.id || '').startsWith('food_lns_1_') || r.lansiaId === 'lns_1') {
          await NS.db.remove('food_logs', r.id);
        }
      }
    } catch (_e) {}

    // Jika sesi aktif saat ini adalah akun demo lama, keluarkan agar login menggunakan akun riil
    const sess = NS.auth && NS.auth.getSession ? NS.auth.getSession() : null;
    if (sess && ([...LEGACY_DEMO_IDS.users_petugas, ...LEGACY_DEMO_IDS.lansia_profiles].includes(sess.userId))) {
      NS.auth.logout();
    }

    localStorage.setItem(REAL_CLEANUP_KEY, '1');
  }

  async function ensureBuiltinMedia() {
    const data = await buildSeedData();
    const deletedIds = new Set(getDeletedBuiltinIds());
    const existingEdu = await NS.db.getAll('edukasi_media');
    const existingMap = Object.fromEntries(existingEdu.map((e) => [e.id, e]));

    await NS.db.remove('edukasi_media', 'edu_v0');
    await NS.db.remove('edukasi_media', 'edu_v1');

    const toPut = data.edukasi_media
      .filter((fresh) => !deletedIds.has(fresh.id))
      .map((fresh) => {
        const prev = existingMap[fresh.id];
        if (!prev) return fresh;
        if (prev.editedByPetugas) return prev;
        // Pertahankan rekaman suara asli petugas jika petugas sudah menggantinya
        if (Array.isArray(prev.langkahDetail) && Array.isArray(fresh.langkahDetail)) {
          const mergedSteps = fresh.langkahDetail.map((fs, idx) => {
            const ps = prev.langkahDetail[idx];
            if (ps && ps.audioBlob) {
              return { ...fs, audioBlob: ps.audioBlob, audioDur: ps.audioDur || fs.audioDur };
            }
            return fs;
          });
          return {
            ...fresh,
            langkahDetail: mergedSteps,
            customVoiceUpdatedAt: prev.customVoiceUpdatedAt || null
          };
        }
        return fresh;
      });

    if (toPut.length > 0) {
      await NS.db.putMany('edukasi_media', toPut, { _fromSync: true });
    }
  }

  async function ensureSeeded() {
    await cleanLegacyDemoSeed();
    await ensureBuiltinMedia();
    return true;
  }

  async function resetAllData() {
    await NS.db.clearAll();
    localStorage.removeItem(DELETED_BUILTIN_EDU_KEY);
    if (NS.auth && NS.auth.logout) NS.auth.logout();
    await ensureBuiltinMedia();
  }

  NS.seed = {
    EDU_CATEGORIES,
    markBuiltinDeleted,
    ensureSeeded,
    resetAllData
  };
})();
