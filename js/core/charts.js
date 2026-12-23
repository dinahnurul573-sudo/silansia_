(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  function renderMultiLineChart({
    title = '',
    subtitle = '',
    labels = [],
    series = [],
    unit = '',
    minY = null,
    maxY = null,
    referenceLines = [],
    emptyText = 'Belum ada data untuk ditampilkan pada grafik.'
  }) {
    if (!labels || labels.length === 0 || !series.some((s) => s.values.some((v) => Number.isFinite(v)))) {
      return `
        <div class="chart-card">
          ${title ? `<h3 class="card-title" style="margin-bottom:4px;">${NS.utils.escapeHtml(title)}</h3>` : ''}
          ${subtitle ? `<p class="chart-sub">${NS.utils.escapeHtml(subtitle)}</p>` : ''}
          <div class="alert-box info" style="margin-top:8px;">${NS.utils.escapeHtml(emptyText)}</div>
        </div>
      `;
    }

    const width = 680;
    const height = 270;
    const padL = 56;
    const padR = 26;
    const padT = 26;
    const padB = 48;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const allNums = [];
    series.forEach((s) => s.values.forEach((v) => { if (Number.isFinite(v)) allNums.push(v); }));
    referenceLines.forEach((r) => { if (Number.isFinite(r.value)) allNums.push(r.value); });

    let yMin = minY !== null ? minY : Math.min(...allNums);
    let yMax = maxY !== null ? maxY : Math.max(...allNums);
    if (yMin === yMax) {
      yMin = Math.max(0, yMin - 10);
      yMax = yMax + 10;
    } else {
      const pad = (yMax - yMin) * 0.14;
      yMin = Math.max(0, Math.floor(yMin - pad));
      yMax = Math.ceil(yMax + pad);
    }

    const xAt = (idx) => {
      if (labels.length === 1) return padL + plotW / 2;
      return padL + (idx / (labels.length - 1)) * plotW;
    };
    const yAt = (val) => {
      const ratio = (val - yMin) / Math.max(1e-6, yMax - yMin);
      return padT + plotH - ratio * plotH;
    };

    const yTicks = 4;
    const gridLinesSvg = [];
    for (let i = 0; i <= yTicks; i += 1) {
      const val = yMin + ((yMax - yMin) * i) / yTicks;
      const y = yAt(val);
      gridLinesSvg.push(`
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#475569" font-size="12" font-weight="600">${Math.round(val)}</text>
      `);
    }

    const refSvg = referenceLines.map((r) => {
      if (!Number.isFinite(r.value) || r.value < yMin || r.value > yMax) return '';
      const ry = yAt(r.value);
      return `
        <line x1="${padL}" y1="${ry.toFixed(1)}" x2="${width - padR}" y2="${ry.toFixed(1)}" stroke="${r.color || '#dc2626'}" stroke-width="1.5" stroke-dasharray="6 4" />
        <text x="${width - padR}" y="${(ry - 5).toFixed(1)}" text-anchor="end" fill="${r.color || '#dc2626'}" font-size="11" font-weight="700">${NS.utils.escapeHtml(r.label || String(r.value))}</text>
      `;
    }).join('');

    const seriesSvg = series.map((s) => {
      const pts = s.values
        .map((v, idx) => (Number.isFinite(v) ? { idx, v, x: xAt(idx), y: yAt(v) } : null))
        .filter(Boolean);
      if (pts.length === 0) return '';

      const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      const circles = pts.map((p) => {
        const ptColor = typeof s.pointColor === 'function' ? s.pointColor(p.v, p.idx) : (s.color || '#0f766e');
        const labelTxt = typeof s.valueLabel === 'function' ? s.valueLabel(p.v, p.idx) : `${p.v}${unit ? ' ' + unit : ''}`;
        return `
          <g>
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="6" fill="#ffffff" stroke="${ptColor}" stroke-width="3" />
            <text x="${p.x.toFixed(1)}" y="${(p.y - 11).toFixed(1)}" text-anchor="middle" fill="#0f172a" font-size="12" font-weight="700">${NS.utils.escapeHtml(String(p.v))}</text>
            <title>${NS.utils.escapeHtml(labels[p.idx])}: ${NS.utils.escapeHtml(labelTxt)}</title>
          </g>
        `;
      }).join('');

      return `
        <path d="${pathD}" fill="none" stroke="${s.color || '#0f766e'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        ${circles}
      `;
    }).join('');

    // Show up to 8 evenly spaced X-axis labels so text never collides
    const stepX = labels.length > 8 ? Math.ceil(labels.length / 8) : 1;
    const xLabelsSvg = labels.map((lbl, idx) => {
      if (idx % stepX !== 0 && idx !== labels.length - 1) return '';
      const x = xAt(idx);
      return `<text x="${x.toFixed(1)}" y="${height - 14}" text-anchor="middle" fill="#334155" font-size="11.5" font-weight="600">${NS.utils.escapeHtml(lbl)}</text>`;
    }).join('');

    return `
      <div class="chart-card">
        <div class="row-between" style="margin-bottom:6px;">
          <div>
            ${title ? `<h3 class="card-title" style="margin:0;">${NS.utils.escapeHtml(title)}</h3>` : ''}
            ${subtitle ? `<p class="chart-sub">${NS.utils.escapeHtml(subtitle)}</p>` : ''}
          </div>
          ${unit ? `<span class="badge badge-info">Satuan: ${NS.utils.escapeHtml(unit)}</span>` : ''}
        </div>

        <div class="chart-legend">
          ${series.map((s) => `
            <span class="chart-legend-item">
              <span class="chart-dot" style="background:${s.color || '#0f766e'};"></span>
              <span>${NS.utils.escapeHtml(s.label)}</span>
            </span>
          `).join('')}
        </div>

        <div style="width:100%;overflow-x:auto;">
          <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="${NS.utils.escapeHtml(title || 'Grafik Kesehatan')}">
            <rect x="0" y="0" width="${width}" height="${height}" rx="10" fill="#ffffff" />
            ${gridLinesSvg.join('')}
            ${refSvg}
            <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.5" />
            ${seriesSvg}
            ${xLabelsSvg}
          </svg>
        </div>
      </div>
    `;
  }

  NS.charts = { renderMultiLineChart };
})();
