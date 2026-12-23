(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix = 'id') {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDaysISO(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDateID(isoDate) {
    if (!isoDate) return '-';
    const parts = String(isoDate).slice(0, 10).split('-');
    if (parts.length !== 3) return isoDate;
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parseInt(parts[2], 10)} ${months[mIdx] || parts[1]} ${parts[0]}`;
  }

  function calcAge(tanggalLahir, fallbackUsia) {
    if (tanggalLahir) {
      const dob = new Date(tanggalLahir);
      if (!Number.isNaN(dob.getTime())) {
        const now = new Date();
        let age = now.getFullYear() - dob.getFullYear();
        const m = now.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
          age -= 1;
        }
        if (age >= 0) return age;
      }
    }
    return Number.isFinite(Number(fallbackUsia)) ? Number(fallbackUsia) : 0;
  }

  function resolveAge(lansia) {
    if (!lansia || typeof lansia !== 'object') return '-';
    const rawUsia = Number(lansia.usia);
    if (Number.isFinite(rawUsia) && rawUsia > 0) return rawUsia;
    if (lansia.tanggalLahir) {
      const dob = new Date(lansia.tanggalLahir);
      if (!Number.isNaN(dob.getTime())) {
        return calcAge(lansia.tanggalLahir);
      }
    }
    return '-';
  }

  function formatTTL(tempatLahir, tanggalLahir) {
    const pob = String(tempatLahir || '').trim();
    const dob = tanggalLahir ? formatDateID(tanggalLahir) : '-';
    if (!pob && (!dob || dob === '-')) return '-';
    return `${pob || '-'}, ${dob || '-'}`;
  }

  function formatGender(jk) {
    if (jk === 'L') return 'Laki-laki';
    if (jk === 'P') return 'Perempuan';
    return '-';
  }

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[.,/\\-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function toNum(val) {
    if (val === '' || val === null || val === undefined) return null;
    if (typeof val === 'string') {
      const s = val.trim();
      if (!s || /^[-–—]+$/.test(s)) return null;
      const n = Number(s.replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    }
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  function toExamNum(val) {
    const n = toNum(val);
    return n !== null && n > 0 ? n : null;
  }

  function formatExamVal(val, unit = '') {
    const n = toExamNum(val);
    if (n === null) return '-';
    return unit ? `${n} ${unit}` : String(n);
  }

  function formatBP(sistolik, diastolik, { spaced = false, withUnit = true } = {}) {
    const s = toExamNum(sistolik);
    const d = toExamNum(diastolik);
    if (s === null || d === null) return '-';
    const sep = spaced ? ' / ' : '/';
    return withUnit ? `${s}${sep}${d} mmHg` : `${s}${sep}${d}`;
  }

  function formatWhatsAppUrl(phone, text = '') {
    const digits = String(phone || '').replace(/[^\d+]/g, '');
    if (!digits) return '';
    let clean = digits.replace(/^\+/, '');
    if (clean.startsWith('0')) {
      clean = '62' + clean.slice(1);
    }
    if (clean.length < 9) return '';
    const msg = text ? `?text=${encodeURIComponent(text)}` : '';
    return `https://wa.me/${clean}${msg}`;
  }

  function formatTimeHHMM(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  NS.utils = {
    escapeHtml,
    uid,
    todayISO,
    addDaysISO,
    formatDateID,
    calcAge,
    resolveAge,
    formatTTL,
    formatGender,
    normalizeText,
    downloadBlob,
    toNum,
    toExamNum,
    formatExamVal,
    formatBP,
    formatWhatsAppUrl,
    formatTimeHHMM
  };
})();
