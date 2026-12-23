(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  function xmlEscape(val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  // IEEE 802.3 CRC-32 table
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let k = 0; k < 8; k += 1) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function u16(v) {
    return [v & 0xff, (v >>> 8) & 0xff];
  }

  function u32(v) {
    return [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
  }

  function buildZip(entries) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes = typeof entry.data === 'string' ? encoder.encode(entry.data) : entry.data;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + name)
      const localHeader = new Uint8Array([
        0x50, 0x4b, 0x03, 0x04,
        ...u16(20), // version needed
        ...u16(0x0800), // UTF-8 filename flag
        ...u16(0), // compression: store
        ...u16(0), ...u16(0x5421), // time & date
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        ...u16(0)
      ]);
      localParts.push(localHeader, nameBytes, dataBytes);

      // Central Directory Header (46 bytes + name)
      const centralHeader = new Uint8Array([
        0x50, 0x4b, 0x01, 0x02,
        ...u16(20),
        ...u16(20),
        ...u16(0x0800),
        ...u16(0),
        ...u16(0), ...u16(0x5421),
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        ...u16(0), ...u16(0), ...u16(0), ...u16(0),
        ...u32(0),
        ...u32(offset)
      ]);
      centralParts.push(centralHeader, nameBytes);

      offset += localHeader.length + nameBytes.length + size;
    }

    const centralSize = centralParts.reduce((s, a) => s + a.length, 0);
    const eocd = new Uint8Array([
      0x50, 0x4b, 0x05, 0x06,
      ...u16(0), ...u16(0),
      ...u16(entries.length),
      ...u16(entries.length),
      ...u32(centralSize),
      ...u32(offset),
      ...u16(0)
    ]);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of [...localParts, ...centralParts, eocd]) {
      out.set(part, pos);
      pos += part.length;
    }
    return out;
  }

  function colLetter(idx) {
    let n = idx + 1;
    let s = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function buildXlsxBytes(sheets) {
    // Shared strings pool
    const sharedStrings = [];
    const strMap = new Map();
    const intern = (str) => {
      const s = String(str);
      if (strMap.has(s)) return strMap.get(s);
      const id = sharedStrings.length;
      sharedStrings.push(s);
      strMap.set(s, id);
      return id;
    };

    const sheetXmls = sheets.map((sheet) => {
      const rows = sheet.rows || [];
      const colWidths = [];
      rows.forEach((row) => {
        row.forEach((cell, cIdx) => {
          const val = cell && typeof cell === 'object' ? cell.v : cell;
          const len = String(val === null || val === undefined ? '' : val).length;
          colWidths[cIdx] = Math.min(42, Math.max(colWidths[cIdx] || 10, len + 4));
        });
      });

      const colsXml = colWidths
        .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
        .join('');

      const rowsXml = rows
        .map((row, rIdx) => {
          const cellsXml = row
            .map((cell, cIdx) => {
              const ref = `${colLetter(cIdx)}${rIdx + 1}`;
              const obj = cell && typeof cell === 'object' && 'v' in cell ? cell : { v: cell, s: rIdx === 0 ? 1 : 2 };
              const style = obj.s !== undefined ? obj.s : 2;
              const val = obj.v;
              if (typeof val === 'number' && Number.isFinite(val)) {
                return `<c r="${ref}" s="${style}"><v>${val}</v></c>`;
              }
              const sid = intern(val === null || val === undefined ? '' : val);
              return `<c r="${ref}" t="s" s="${style}"><v>${sid}</v></c>`;
            })
            .join('');
          return `<row r="${rIdx + 1}">${cellsXml}</row>`;
        })
        .join('');

      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml || '<col min="1" max="1" width="16" customWidth="1"/>'}</cols>
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;
    });

    const sstXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">
  ${sharedStrings.map((s) => `<si><t xml:space="preserve">${xmlEscape(s)}</t></si>`).join('')}
</sst>`;

    // Styles: 0=default, 1=header teal bold, 2=bordered cell, 3=hijau, 4=kuning, 5=merah
    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="2" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
</styleSheet>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets.map((s, i) => `<sheet name="${xmlEscape(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}
  </sheets>
</workbook>`;

    const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId${sheets.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const entries = [
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: rootRelsXml },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: wbRelsXml },
      { name: 'xl/styles.xml', data: stylesXml },
      { name: 'xl/sharedStrings.xml', data: sstXml },
      ...sheetXmls.map((xml, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: xml }))
    ];

    return buildZip(entries);
  }

  function statusStyle(status) {
    if (status === 'merah') return 5;
    if (status === 'kuning') return 4;
    return 3;
  }

  function buildRekapExcelBytes(rows, stats, tindakLanjutList = [], lansiaMap = {}) {
    const sheet1Rows = [
      [
        'Tanggal', 'Nama Lansia', 'Usia', 'Tanggal Lahir', 'Posbindu',
        'Sistolik (mmHg)', 'Diastolik (mmHg)', 'Nadi', 'Suhu (C)', 'RR', 'SpO2 (%)',
        'BB (kg)', 'TB (cm)', 'IMT', 'Lingkar Perut (cm)',
        'Jenis Gula', 'Gula Darah (mg/dL)', 'Asam Urat (mg/dL)', 'Kolesterol (mg/dL)',
        'Skrining Kemenkes (SKILAS/AKS)', 'Status Risiko', 'Ringkasan Klinis', 'Catatan Petugas'
      ],
      ...rows.map((r) => [
        r.tanggal, r.lansiaNama, r.usia, r.tanggalLahir || '-', r.posbindu,
        r.sistolik, r.diastolik, r.nadi, r.suhu, r.rr, r.spo2,
        r.bb, r.tb, r.imt, r.lingkarPerut,
        r.jenisGula, r.gulaDarah, r.asamUrat, r.kolesterol,
        r.skilasLabel || '-',
        { v: r.overallLabel, s: statusStyle(r.statusRisiko) },
        r.ringkasanKlinis, r.catatanPetugas
      ])
    ];

    const sheet2Rows = [
      ['Indikator Statistik Skrining', 'Nilai'],
      ['Total Pemeriksaan', stats.total ?? rows.length],
      ['Status Normal (Hijau)', stats.hijau ?? 0],
      ['Status Waspada (Kuning)', stats.kuning ?? 0],
      ['Status Risiko Tinggi (Merah)', stats.merah ?? 0],
      ['Tanggal Ekspor', NS.utils.todayISO()]
    ];

    const sheet3Rows = [
      ['Nama Lansia', 'Prioritas', 'Jenis Tindak Lanjut', 'Judul', 'Target Tanggal', 'Status', 'Petugas', 'Deskripsi'],
      ...tindakLanjutList.map((t) => [
        lansiaMap[t.lansiaId]?.nama || t.lansiaId,
        t.prioritas,
        t.jenis,
        t.judul,
        t.targetTanggal,
        t.status,
        t.petugasNama || '-',
        t.deskripsi
      ])
    ];

    return buildXlsxBytes([
      { name: 'Rekap Skrining', rows: sheet1Rows },
      { name: 'Ringkasan Statistik', rows: sheet2Rows },
      { name: 'Tindak Lanjut', rows: sheet3Rows }
    ]);
  }

  function buildIndividuExcelBytes(lansia, exams, tindakLanjutList = [], extraInfo = {}) {
    const usia = NS.utils.resolveAge ? NS.utils.resolveAge(lansia) : (lansia.usia || NS.utils.calcAge(lansia.tanggalLahir));
    const ttl = NS.utils.formatTTL ? NS.utils.formatTTL(lansia.tempatLahir, lansia.tanggalLahir) : (lansia.tanggalLahir || '-');
    const jk = NS.utils.formatGender ? NS.utils.formatGender(lansia.jenisKelamin) : (lansia.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan');
    const sheet1Rows = [
      ['Data Profil Lansia', 'Keterangan'],
      ['Nama Lengkap', lansia.nama || '-'],
      ['Tempat & Tanggal Lahir (TTL)', ttl],
      ['Umur', usia === '-' ? '-' : `${usia} Tahun`],
      ['Jenis Kelamin', jk],
      ['Alamat', lansia.alamat || '-'],
      ['Posbindu', lansia.posbindu || '-'],
      ['No. Kontak', lansia.noHp || '-'],
      ['Riwayat Penyakit', (lansia.riwayatPenyakit && lansia.riwayatPenyakit.length) ? lansia.riwayatPenyakit.join(', ') : '-'],
      ['Alergi', lansia.alergi || '-'],
      ['Pola Makan Terakhir', extraInfo.dietSummary || '-'],
      ['Keamanan Rumah', extraInfo.safetySummary || '-']
    ];

    const sheet2Rows = [
      [
        'Tanggal', 'Petugas Pemeriksa', 'Sistolik (mmHg)', 'Diastolik (mmHg)', 'Nadi (x/mnt)', 'Suhu (C)', 'RR (x/mnt)', 'SpO2 (%)',
        'BB (kg)', 'TB (cm)', 'IMT', 'Lingkar Perut (cm)', 'Jenis Gula', 'Gula Darah (mg/dL)', 'Asam Urat (mg/dL)', 'Kolesterol (mg/dL)',
        'Skrining Kemenkes', 'Keluhan', 'Status', 'Catatan Petugas'
      ],
      ...exams.map((rawEx) => {
        const ex = NS.clinical.normalizeExam(rawEx, lansia.jenisKelamin);
        return [
          ex.tanggal || '-',
          ex.petugasNama || '-',
          ex.ttv?.sistolik ?? '-',
          ex.ttv?.diastolik ?? '-',
          ex.ttv?.nadi ?? '-',
          ex.ttv?.suhu ?? '-',
          ex.ttv?.rr ?? '-',
          ex.ttv?.spo2 ?? '-',
          ex.antropometri?.bb ?? '-',
          ex.antropometri?.tb ?? '-',
          ex.antropometri?.imt ?? '-',
          ex.antropometri?.lingkarPerut ?? '-',
          NS.utils.toExamNum(ex.lab?.gulaDarah) !== null ? (ex.lab?.jenisGula || 'GDS') : '-',
          ex.lab?.gulaDarah ?? '-',
          ex.lab?.asamUrat ?? '-',
          ex.lab?.kolesterol ?? '-',
          ex.klasifikasi?.kemenkes?.measured ? ex.klasifikasi.kemenkes.label : '-',
          ex.keluhan || '-',
          { v: ex.klasifikasi?.overallLabel || ex.statusRisiko || '-', s: statusStyle(ex.statusRisiko) },
          ex.catatanPetugas || '-'
        ];
      })
    ];

    const sheet3Rows = [
      ['Judul Tindak Lanjut', 'Jenis', 'Target Tanggal', 'Status', 'Deskripsi'],
      ...tindakLanjutList.map((t) => [t.judul, t.jenis, t.targetTanggal, t.status, t.deskripsi])
    ];

    return buildXlsxBytes([
      { name: 'Profil Lansia', rows: sheet1Rows },
      { name: 'Riwayat Pemeriksaan', rows: sheet2Rows },
      { name: 'Tindak Lanjut', rows: sheet3Rows }
    ]);
  }

  function downloadRekapExcel(rows, stats, tindakLanjutList, lansiaMap) {
    const bytes = buildRekapExcelBytes(rows, stats, tindakLanjutList, lansiaMap);
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    NS.utils.downloadBlob(blob, `SILANSIA_Rekap_Skrining_${NS.utils.todayISO()}.xlsx`);
  }

  function downloadIndividuExcel(lansia, exams, tindakLanjutList, extraInfo) {
    const bytes = buildIndividuExcelBytes(lansia, exams, tindakLanjutList, extraInfo);
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const safeName = (lansia.nama || 'lansia').replace(/[^a-zA-Z0-9]+/g, '_');
    NS.utils.downloadBlob(blob, `SILANSIA_Riwayat_${safeName}.xlsx`);
  }

  function buildLaporanPosyanduExcelBytes({
    lansiaList = [],
    exams = [],
    kehadiranList = [],
    evaluations = [],
    lansiaMap = {},
    dateFrom = '',
    dateTo = '',
    filterLansiaId = 'ALL',
    filterPos = 'ALL',
    filterRisk = 'ALL'
  } = {}) {
    const dataset = NS.clinical.buildRekapDataset({
      lansiaList,
      exams,
      filterFrom: dateFrom,
      filterTo: dateTo,
      filterLansiaId,
      filterPos,
      filterRisk
    });
    const activeLansia = dataset.activeLansia;
    const mergedLansiaMap = { ...dataset.lansiaMap, ...lansiaMap };
    const inPeriod = (tgl) => {
      const d = String(tgl || '').slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    };

    const filteredExams = dataset.filteredExams;
    const filteredKehadiran = kehadiranList.filter((k) => inPeriod(k.tanggal));
    const filteredEvals = evaluations.filter((ev) => inPeriod(ev.tanggal));

    // Sheet 1: Data Lansia (Lengkap dengan TTL, Umur, JK, Alamat, Riwayat Penyakit, Alergi)
    const sheet1Rows = [
      [
        'No', 'ID Lansia', 'Nama Lengkap', 'Tempat Lahir', 'Tanggal Lahir', 'Tempat & Tanggal Lahir (TTL)',
        'Umur (Th)', 'Jenis Kelamin', 'Alamat', 'Posbindu', 'No. Kontak',
        'Riwayat Penyakit', 'Alergi', 'Jumlah Pemeriksaan', 'Pemeriksaan Terakhir', 'Petugas Terakhir'
      ],
      ...dataset.lansiaSummaries.map((s, idx) => [
        idx + 1,
        s.lansiaId,
        s.lansiaNama,
        s.tempatLahir,
        s.tanggalLahir,
        s.ttl,
        s.usia,
        s.jenisKelaminLabel,
        s.alamat,
        s.posbindu,
        s.noHp,
        s.riwayatPenyakit,
        s.alergi,
        s.totalPemeriksaan,
        s.tanggalTerakhir,
        s.petugasTerakhir
      ])
    ];

    // Sheet 2: Hasil Pemeriksaan (Seluruh riwayat pemeriksaan berdasarkan tanggal & petugas + lansia yg belum diperiksa)
    const sheet2Rows = [
      [
        'No', 'Nama Lengkap', 'Tempat & Tanggal Lahir (TTL)', 'Umur (Th)', 'Jenis Kelamin', 'Alamat', 'Posbindu',
        'Tanggal Pemeriksaan', 'Petugas Pemeriksa',
        'TD Sistolik (mmHg)', 'TD Diastolik (mmHg)', 'Nadi (x/mnt)', 'Suhu (C)', 'RR (x/mnt)', 'SpO2 (%)',
        'Berat Badan (kg)', 'Tinggi Badan (cm)', 'IMT', 'Lingkar Perut (cm)',
        'Jenis Gula', 'Gula Darah (mg/dL)', 'Asam Urat (mg/dL)', 'Kolesterol (mg/dL)',
        'Skrining Kemenkes (SKILAS/AKS)', 'Keluhan', 'Catatan Petugas', 'Status Risiko', 'Ringkasan Klinis'
      ],
      ...dataset.rows.map((r, idx) => [
        idx + 1,
        r.lansiaNama,
        r.ttl,
        r.usia,
        r.jenisKelaminLabel,
        r.alamat,
        r.posbindu,
        r.tanggal,
        r.petugasNama,
        r.sistolik,
        r.diastolik,
        r.nadi,
        r.suhu,
        r.rr,
        r.spo2,
        r.bb,
        r.tb,
        r.imt,
        r.lingkarPerut,
        r.jenisGula,
        r.gulaDarah,
        r.asamUrat,
        r.kolesterol,
        r.skilasLabel,
        r.keluhan,
        r.catatanPetugas,
        { v: r.overallLabel, s: r.hasExam ? statusStyle(r.statusRisiko) : 2 },
        r.ringkasanKlinis
      ])
    ];

    // Sheet 3: Riwayat Kehadiran
    const statusHadirLabel = { hadir: 'Hadir', tidak_hadir: 'Tidak Hadir', izin: 'Izin / Sakit' };
    const sheet3Rows = [
      ['Nama Lansia', 'Tanggal Kegiatan', 'Status Kehadiran', 'Keterangan', 'Petugas Pencatat'],
      ...filteredKehadiran
        .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))
        .map((k) => {
          const l = mergedLansiaMap[k.lansiaId] || {};
          const stLabel = statusHadirLabel[k.status] || k.status || '-';
          const stStyle = k.status === 'hadir' ? 3 : k.status === 'tidak_hadir' ? 5 : 4;
          return [
            l.nama || k.lansiaNama || k.lansiaId || '-',
            k.tanggal || '-',
            { v: stLabel, s: stStyle },
            k.keterangan || '-',
            k.petugasNama || '-'
          ];
        })
    ];

    // Sheet 4: Rekapitulasi (Statistik + Tabel Rekapitulasi Terintegrasi Seluruh Lansia & Riwayat)
    const hadirCount = filteredKehadiran.filter((k) => k.status === 'hadir').length;
    const tidakHadirCount = filteredKehadiran.filter((k) => k.status === 'tidak_hadir').length;
    const izinCount = filteredKehadiran.filter((k) => k.status === 'izin').length;
    const periodeLabel = (dateFrom || dateTo)
      ? `${dateFrom || 'Awal'} s/d ${dateTo || 'Sekarang'}`
      : 'Semua Periode';

    const rekapIntegratedHeaders = [
      'No', 'Nama Lengkap', 'TTL (Tempat, Tgl Lahir)', 'Umur (Th)', 'Jenis Kelamin', 'Alamat', 'Posbindu',
      'Jml Riwayat Periksa', 'Tanggal Pemeriksaan', 'Petugas Pemeriksa',
      'Sistolik (mmHg)', 'Diastolik (mmHg)', 'BB (kg)', 'TB (cm)', 'IMT', 'Lingkar Perut (cm)',
      'Nadi', 'Suhu (C)', 'RR', 'SpO2 (%)', 'Gula Darah', 'Asam Urat', 'Kolesterol',
      'SKILAS/AKS', 'Keluhan', 'Catatan Petugas', 'Status Risiko'
    ].map((h) => ({ v: h, s: 1 }));

    const sheet4Rows = [
      ['Indikator Rekapitulasi SILANSIA', 'Nilai / Jumlah', 'Keterangan'],
      ['Periode Laporan', periodeLabel, 'Rentang tanggal penyaringan data'],
      ['Jumlah Lansia Terdaftar', activeLansia.length, 'Total lansia aktif dalam database bersama'],
      ['Lansia Sudah Diperiksa', dataset.stats.sudahDiperiksa, 'Lansia dengan minimal 1 riwayat pemeriksaan'],
      ['Lansia Belum Diperiksa', dataset.stats.belumDiperiksa, 'Tetap tercatat dalam rekapitulasi terintegrasi'],
      ['Jumlah Lansia yang Hadir', hadirCount, 'Total catatan kehadiran berstatus Hadir'],
      ['Jumlah Lansia yang Tidak Hadir', tidakHadirCount, 'Total catatan kehadiran berstatus Tidak Hadir'],
      ['Jumlah Lansia Izin / Sakit', izinCount, 'Total catatan kehadiran berstatus Izin'],
      ['Jumlah Pemeriksaan Berdasarkan Periode', filteredExams.length, `Pemeriksaan pada periode ${periodeLabel}`],
      ['Pemeriksaan Normal (Hijau)', dataset.stats.hijau, 'Hasil skrining baik'],
      ['Pemeriksaan Waspada (Kuning)', dataset.stats.kuning, 'Perlu pemantauan'],
      ['Pemeriksaan Risiko Tinggi (Merah)', dataset.stats.merah, 'Perlu tindak lanjut / rujukan'],
      ['Jumlah Evaluasi Keluhan Harian', filteredEvals.length, 'Total catatan evaluasi diri lansia'],
      ['Tanggal Ekspor Laporan', NS.utils.todayISO(), 'Dibuat otomatis oleh aplikasi SILANSIA'],
      [],
      [{ v: 'REKAPITULASI TERINTEGRASI DATA & RIWAYAT PEMERIKSAAN LANSIA (SEMUA PETUGAS)', s: 1 }],
      rekapIntegratedHeaders,
      ...dataset.rows.map((r, idx) => [
        idx + 1,
        r.lansiaNama,
        r.ttl,
        r.usia,
        r.jenisKelaminLabel,
        r.alamat,
        r.posbindu,
        r.totalRiwayat,
        r.tanggal,
        r.petugasNama,
        r.sistolik,
        r.diastolik,
        r.bb,
        r.tb,
        r.imt,
        r.lingkarPerut,
        r.nadi,
        r.suhu,
        r.rr,
        r.spo2,
        r.gulaDarah !== '-' ? `${r.gulaDarah} (${r.jenisGula})` : '-',
        r.asamUrat,
        r.kolesterol,
        r.skilasLabel,
        r.keluhan,
        r.catatanPetugas,
        { v: r.overallLabel, s: r.hasExam ? statusStyle(r.statusRisiko) : 2 }
      ])
    ];

    // Sheet 5: Evaluasi Harian
    const perubahanLabel = { membaik: 'Membaik', tetap: 'Tetap', memburuk: 'Memburuk' };
    const tingkatLabel = { tidak_ada: 'Tidak ada keluhan', ringan: 'Ringan', sedang: 'Sedang', berat: 'Berat' };
    const sheet5Rows = [
      ['Nama Lansia', 'Tanggal Evaluasi', 'Keluhan', 'Tingkat Keluhan', 'Perubahan Keluhan', 'Tindakan yang Dilakukan', 'Catatan Tambahan', 'Arahan Petugas'],
      ...filteredEvals
        .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))
        .map((ev) => {
          const l = mergedLansiaMap[ev.lansiaId] || {};
          const kelList = [...(ev.keluhan || []), ev.keluhanLainnya].filter(Boolean).join(', ') || 'Tidak ada';
          const tindList = [...(ev.tindakan || []), ev.tindakanLainnya].filter(Boolean).join(', ') || '-';
          const sevStyle = ev.tingkatKeluhan === 'berat' ? 5 : ev.tingkatKeluhan === 'sedang' ? 4 : 3;
          return [
            l.nama || ev.lansiaId || '-',
            ev.tanggal || '-',
            kelList,
            { v: tingkatLabel[ev.tingkatKeluhan] || ev.tingkatKeluhan || '-', s: sevStyle },
            perubahanLabel[ev.perubahan] || ev.perubahan || '-',
            tindList,
            ev.catatan || '-',
            ev.arahanPetugas || '-'
          ];
        })
    ];

    return buildXlsxBytes([
      { name: 'Data Lansia', rows: sheet1Rows },
      { name: 'Hasil Pemeriksaan', rows: sheet2Rows },
      { name: 'Riwayat Kehadiran', rows: sheet3Rows },
      { name: 'Rekapitulasi', rows: sheet4Rows },
      { name: 'Evaluasi Harian', rows: sheet5Rows }
    ]);
  }

  function downloadLaporanPosyanduExcel(opts = {}) {
    const bytes = buildLaporanPosyanduExcelBytes(opts);
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const suffix = opts.fileSuffix ? `_${opts.fileSuffix.replace(/[^a-zA-Z0-9]+/g, '_')}` : '';
    NS.utils.downloadBlob(blob, `SILANSIA_Laporan${suffix}_${NS.utils.todayISO()}.xlsx`);
  }

  NS.exportExcel = {
    buildXlsxBytes,
    buildRekapExcelBytes,
    buildIndividuExcelBytes,
    buildLaporanPosyanduExcelBytes,
    downloadRekapExcel,
    downloadIndividuExcel,
    downloadLaporanPosyanduExcel
  };
})();
