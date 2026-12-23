(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  function getYouTubeId(url) {
    try {
      const u = new URL(url);
      if (u.hostname.includes('youtu.be')) {
        return u.pathname.slice(1).split('/')[0] || null;
      }
      if (u.hostname.includes('youtube.com')) {
        const v = u.searchParams.get('v');
        if (v) return v;
        if (u.pathname.startsWith('/embed/')) return u.pathname.split('/embed/')[1]?.split('/')[0] || null;
        if (u.pathname.startsWith('/shorts/')) return u.pathname.split('/shorts/')[1]?.split('/')[0] || null;
      }
    } catch (_e) {}
    return null;
  }

  function toYouTubeEmbed(url) {
    const id = getYouTubeId(url);
    return id ? `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1&enablejsapi=1` : null;
  }

  const THUMB_PALETTES = {
    'Pola makan sehat bagi lansia': ['#15803d', '#22c55e', 'Pola Makan Sehat'],
    'Aktivitas fisik dan olahraga ringan': ['#0f766e', '#14b8a6', 'Aktivitas Fisik'],
    'Kepatuhan minum obat': ['#0369a1', '#0ea5e9', 'Kepatuhan Obat'],
    'Pencegahan penyakit dan menjaga kesehatan': ['#0d9488', '#2dd4bf', 'Cegah Penyakit'],
    'Pengelolaan stres dan kesehatan mental': ['#6d28d9', '#a78bfa', 'Kesehatan Mental'],
    'Mengenali gejala dan perubahan kondisi kesehatan': ['#b45309', '#f59e0b', 'Kenali Gejala'],
    'Pengendalian hipertensi': ['#b91c1c', '#f87171', 'Hipertensi'],
    'Pemeriksaan kesehatan rutin': ['#1d4ed8', '#60a5fa', 'Periksa Rutin'],
    'Perawatan diri lansia': ['#047857', '#34d399', 'Perawatan Diri']
  };

  function buildThumbSvgDataUri(video) {
    const pal = THUMB_PALETTES[video.kategori] || ['#0f766e', '#0284c7', 'Edukasi Lansia'];
    const title = String(video.judul || 'Video Edukasi').slice(0, 42);
    const cat = String(pal[2] || video.kategori || 'Edukasi');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${pal[0]}"/>
          <stop offset="100%" stop-color="${pal[1]}"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#g)"/>
      <circle cx="540" cy="70" r="95" fill="rgba(255,255,255,0.12)"/>
      <circle cx="95" cy="300" r="110" fill="rgba(255,255,255,0.1)"/>
      <rect x="34" y="34" rx="14" ry="14" width="240" height="40" fill="rgba(15,23,42,0.42)"/>
      <text x="52" y="61" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700">${NS.utils.escapeHtml(cat)}</text>
      <circle cx="320" cy="175" r="48" fill="rgba(255,255,255,0.94)"/>
      <polygon points="306,152 348,175 306,198" fill="${pal[0]}"/>
      <text x="320" y="275" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800">${NS.utils.escapeHtml(title)}</text>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  function renderVideoThumbHtml(video) {
    const fallbackUri = buildThumbSvgDataUri(video);
    const ytId = video.sumber === 'url' ? getYouTubeId(video.urlOrPreset) : null;
    const imgSrc = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : fallbackUri;
    const dur = video.durasi || 'Video';
    return `
      <div class="yt-thumb">
        <img src="${imgSrc}" alt="${NS.utils.escapeHtml(video.judul)}" onerror="this.onerror=null;this.src='${fallbackUri}';" />
        <span class="yt-duration-badge">${NS.utils.escapeHtml(dur)}</span>
      </div>
    `;
  }

  function getVideoSteps(video) {
    if (!video) return [];
    if (Array.isArray(video.langkahDetail) && video.langkahDetail.length > 0) {
      return video.langkahDetail;
    }
    const raw = video.panduanTeks || [];
    return raw.map((t, i) => {
      const clean = String(t || '').replace(/^\d+\.\s*/, '');
      return {
        animKey: video.urlOrPreset || 'rom_leher',
        judulLangkah: `Langkah ${i + 1}`,
        hitungan: 'Ikuti Pelan-Pelan',
        layarTeks: clean,
        narasi: clean,
        jedaDetik: 5
      };
    });
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(' ');
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function easeInOutSine(x) {
    return -(Math.cos(Math.PI * Math.max(0, Math.min(1, x))) - 1) / 2;
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width = 6) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const head = 16;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCurvedGuide(ctx, cx, cy, r, startA, endA, color = '#ea580c') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.setLineDash([9, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.stroke();
    ctx.setLineDash([]);
    const ex = cx + Math.cos(endA) * r;
    const ey = cy + Math.sin(endA) * r;
    const tangent = endA + Math.PI / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - 13 * Math.cos(tangent - 0.5), ey - 13 * Math.sin(tangent - 0.5));
    ctx.lineTo(ex - 13 * Math.cos(tangent + 0.5), ey - 13 * Math.sin(tangent + 0.5));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawJointHighlight(ctx, x, y, tSec, color = '#f59e0b', baseR = 16) {
    const pulse = (Math.sin(tSec * 3.5) + 1) / 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.25 + pulse * 0.45;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, baseR + pulse * 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBeatCounter(ctx, cx, y, tSec, count = 4, isPlaying = false) {
    const activeBeat = isPlaying ? Math.floor((tSec * 1.15) % count) : 0;
    const gap = 48;
    const startX = cx - ((count - 1) * gap) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(startX - 30, y - 24, (count - 1) * gap + 60, 48, 24);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < count; i += 1) {
      const bx = startX + i * gap;
      const isActive = i === activeBeat;
      ctx.fillStyle = isActive ? '#0f766e' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(bx, y, isActive ? 18 : 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isActive ? '#ffffff' : '#475569';
      ctx.font = isActive ? 'bold 18px "Segoe UI", sans-serif' : 'bold 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), bx, y + 6);
    }
    ctx.restore();
  }

  function drawBadgePill(ctx, x, y, text, bg = '#fef3c7', fg = '#92400e', align = 'center') {
    ctx.save();
    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    const padX = 22;
    const w = ctx.measureText(text).width + padX * 2;
    const h = 42;
    const left = align === 'center' ? x - w / 2 : x;
    ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(left, y, w, h, 21);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.fillText(text, left + w / 2, y + 28);
    ctx.restore();
  }

  function drawCrossMark(ctx, x, y, r, color = '#dc2626') {
    ctx.save();
    ctx.fillStyle = 'rgba(254, 226, 226, 0.96)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    const d = r * 0.48;
    ctx.beginPath();
    ctx.moveTo(x - d, y - d);
    ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d);
    ctx.lineTo(x - d, y + d);
    ctx.stroke();
    ctx.restore();
  }

  function drawCheckBadge(ctx, x, y, r = 20) {
    ctx.save();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.42, y + 1);
    ctx.lineTo(x - r * 0.1, y + r * 0.36);
    ctx.lineTo(x + r * 0.46, y - r * 0.34);
    ctx.stroke();
    ctx.restore();
  }

  function drawRoomBackdrop(ctx, box, tSec, floorY) {
    const { x, y, w, h } = box;
    // Dinding ruang tamu hangat dan cerah untuk lansia
    const wallGrad = ctx.createLinearGradient(x, y, x, floorY);
    wallGrad.addColorStop(0, '#fffbeb');
    wallGrad.addColorStop(1, '#ecfeff');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(x, y, w, floorY - y);

    // Papan bingkai dinding dekoratif (suasana rumah nyaman)
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x + w - 135, y + 78, 86, 66, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#86efac';
    ctx.fillRect(x + w - 125, y + 88, 66, 46);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(x + w - 92, y + 112, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Jendela pagi terang dengan tirai lembut
    ctx.save();
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(x + 32, y + 74, 118, 152, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 91, y + 74);
    ctx.lineTo(x + 91, y + 226);
    ctx.moveTo(x + 32, y + 150);
    ctx.lineTo(x + 150, y + 150);
    ctx.stroke();

    // Tirai lembut di sisi jendela
    ctx.fillStyle = 'rgba(20, 184, 166, 0.25)';
    ctx.fillRect(x + 34, y + 76, 22, 148);
    ctx.fillRect(x + 126, y + 76, 22, 148);

    // Sinar matahari pagi lembut
    const sunGrad = ctx.createLinearGradient(x + 32, y + 74, x + 230, floorY);
    sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
    sunGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.moveTo(x + 32, y + 74);
    ctx.lineTo(x + 150, y + 74);
    ctx.lineTo(x + 290, floorY);
    ctx.lineTo(x + 76, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Tanaman hias pot terakota di pojok kanan
    ctx.save();
    const sway = Math.sin(tSec * 1.1) * 2.5;
    const potX = x + w - 70;
    ctx.fillStyle = '#c2410c';
    ctx.beginPath();
    ctx.moveTo(potX - 20, floorY - 46);
    ctx.lineTo(potX + 20, floorY - 46);
    ctx.lineTo(potX + 14, floorY);
    ctx.lineTo(potX - 14, floorY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#15803d';
    [
      [-16, -30, -0.45],
      [0, -42, 0],
      [16, -28, 0.45]
    ].forEach(([dx, dy, rot]) => {
      ctx.save();
      ctx.translate(potX, floorY - 46);
      ctx.rotate(rot + sway * 0.02);
      ctx.beginPath();
      ctx.ellipse(dx * 0.4, dy * 0.72, 11, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();

    // Lantai kayu hangat
    const floorGrad = ctx.createLinearGradient(x, floorY, x, y + h);
    floorGrad.addColorStop(0, '#ead4b4');
    floorGrad.addColorStop(1, '#d3b58e');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(x, floorY, w, y + h - floorY);
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x + w, floorY);
    ctx.moveTo(x, floorY + 26);
    ctx.lineTo(x + w, floorY + 26);
    ctx.stroke();
  }

  function drawChair(ctx, cx, floorY) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 6, 86, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kaki kursi kayu kokoh
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(cx - 66, floorY - 78, 15, 78, 5);
    ctx.roundRect(cx + 46, floorY - 78, 15, 78, 5);
    ctx.fill();

    // Sandaran empuk & dudukan nyaman
    const cushGrad = ctx.createLinearGradient(cx - 72, floorY - 190, cx + 62, floorY - 82);
    cushGrad.addColorStop(0, '#94a3b8');
    cushGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = cushGrad;
    ctx.beginPath();
    ctx.roundRect(cx - 74, floorY - 192, 28, 114, 12);
    ctx.roundRect(cx - 68, floorY - 96, 132, 25, 12);
    ctx.fill();
    ctx.restore();
  }

  function drawAnatomicalLimb(ctx, x1, y1, x2, y2, w1, w2, fillColor, strokeColor) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    ctx.save();
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(x1 + nx * (w1 / 2), y1 + ny * (w1 / 2));
    ctx.lineTo(x2 + nx * (w2 / 2), y2 + ny * (w2 / 2));
    ctx.arc(x2, y2, w2 / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    ctx.lineTo(x1 - nx * (w1 / 2), y1 - ny * (w1 / 2));
    ctx.arc(x1, y1, w1 / 2, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
    ctx.closePath();
    ctx.fill();
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFriendlyPerson(ctx, cx, floorY, opts = {}) {
    const {
      seated = false,
      showChair = true,
      tSec = 0,
      isSpeaking = false,
      headShiftX = 0,
      headTilt = 0,
      headYaw = 0,
      shoulderY = 0,
      leftArm = null,
      rightArm = null,
      leftLeg = null,
      rightLeg = null,
      happy = true,
      scale = 1.0
    } = opts;

    ctx.save();
    ctx.translate(cx, floorY);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -floorY);

    const breath = Math.sin(tSec * 1.45) * 1.8;

    if (seated && showChair) {
      drawChair(ctx, cx, floorY);
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, floorY + 6, 64, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const hipY = seated ? floorY - 98 : floorY - 148;
    const shoulderBaseY = (seated ? hipY - 102 : hipY - 110) + shoulderY + breath * 0.45;
    const headX = cx + headShiftX;
    const headY = shoulderBaseY - 62;

    // 1. Kaki dengan celana panjang rapi & sepatu nyaman
    const drawLeg = (sx, sy, kx, ky, fx, fy) => {
      drawAnatomicalLimb(ctx, sx, sy, kx, ky, 30, 23, '#334155', '#1e293b');
      drawAnatomicalLimb(ctx, kx, ky, fx, fy, 22, 16, '#334155', '#1e293b');
      // Sepatu olahraga lansia nyaman
      ctx.save();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(fx + 9, fy + 5, 21, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(fx - 9, fy + 10, 36, 5, 2.5);
      ctx.fill();
      ctx.restore();
    };

    const lLeg = leftLeg || (seated
      ? [cx - 21, hipY, cx - 28, hipY + 48, cx - 28, floorY - 8]
      : [cx - 21, hipY, cx - 26, hipY + 72, cx - 28, floorY - 8]);
    const rLeg = rightLeg || (seated
      ? [cx + 21, hipY, cx + 28, hipY + 48, cx + 28, floorY - 8]
      : [cx + 21, hipY, cx + 26, hipY + 72, cx + 28, floorY - 8]);

    drawLeg(...lLeg);
    drawLeg(...rLeg);

    // 2. Baju Senam Posbindu Cerah & Kerah Rapi
    const shirtGrad = ctx.createLinearGradient(cx - 46, shoulderBaseY, cx + 46, hipY + 18);
    shirtGrad.addColorStop(0, '#14b8a6');
    shirtGrad.addColorStop(1, '#0f766e');
    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 46, shoulderBaseY + 8);
    ctx.quadraticCurveTo(cx, shoulderBaseY - 12, cx + 46, shoulderBaseY + 8);
    ctx.lineTo(cx + 40, hipY + 18);
    ctx.quadraticCurveTo(cx, hipY + 28, cx - 40, hipY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0d5e58';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Garis aksen baju olahraga putih lembut
    ctx.strokeStyle = 'rgba(240, 253, 250, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 32, shoulderBaseY + 14);
    ctx.lineTo(cx - 28, hipY + 14);
    ctx.moveTo(cx + 32, shoulderBaseY + 14);
    ctx.lineTo(cx + 28, hipY + 14);
    ctx.stroke();

    // Kerah baju putih bersih
    ctx.fillStyle = '#f0fdfa';
    ctx.beginPath();
    ctx.moveTo(cx - 18, shoulderBaseY - 2);
    ctx.lineTo(cx, shoulderBaseY + 18);
    ctx.lineTo(cx + 18, shoulderBaseY - 2);
    ctx.closePath();
    ctx.fill();

    // 3. Lengan (baju lengan pendek + lengan kulit hangat + tangan jelas)
    const drawArm = (sx, sy, ex, ey, hx, hy) => {
      drawAnatomicalLimb(ctx, sx, sy, ex, ey, 23, 18, '#0d9488', '#0f766e');
      drawAnatomicalLimb(ctx, ex, ey, hx, hy, 16, 13, '#f6c79e', '#d99b6c');
      ctx.save();
      ctx.fillStyle = '#f6c79e';
      ctx.strokeStyle = '#d99b6c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 12, 10, Math.atan2(hy - ey, hx - ex), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const lArm = leftArm || [cx - 43, shoulderBaseY + 12, cx - 63, shoulderBaseY + 58, cx - 54, shoulderBaseY + 106];
    const rArm = rightArm || [cx + 43, shoulderBaseY + 12, cx + 63, shoulderBaseY + 58, cx + 54, shoulderBaseY + 106];
    drawArm(...lArm);
    drawArm(...rArm);

    // 4. Leher
    ctx.fillStyle = '#f6c79e';
    ctx.fillRect(cx - 12, headY + 30, 24, 28);
    ctx.fillStyle = 'rgba(180, 83, 9, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, headY + 39, 12, 6, 0, 0, Math.PI);
    ctx.fill();

    // 5. Kepala ramah, rambut perak, kacamata & gerak mulut alami
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(headTilt);

    const yawOffset = Math.max(-1, Math.min(1, headYaw)) * 15;

    ctx.fillStyle = '#eec096';
    ctx.strokeStyle = '#d99b6c';
    ctx.lineWidth = 2;
    if (yawOffset > -12) {
      ctx.beginPath();
      ctx.ellipse(-40 + yawOffset * 0.25, 2, 7, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (yawOffset < 12) {
      ctx.beginPath();
      ctx.ellipse(40 + yawOffset * 0.25, 2, 7, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Sanggul perak lembut
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(-yawOffset * 0.4, -28, 20, 0, Math.PI * 2);
    ctx.fill();

    // Wajah hangat
    const faceGrad = ctx.createRadialGradient(-8 + yawOffset, -10, 8, 0, 0, 44);
    faceGrad.addColorStop(0, '#fde2c8');
    faceGrad.addColorStop(1, '#f3be91');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(0, 1, 39, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d99b6c';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Rambut perak depan
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, -8, 41, Math.PI * 1.04, Math.PI * 1.96);
    ctx.quadraticCurveTo(yawOffset, -20, -40, -8);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Rona pipi sehat
    ctx.fillStyle = 'rgba(244, 114, 182, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-20 + yawOffset, 10, 9, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(20 + yawOffset, 10, 9, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const blinkCycle = (tSec % 3.6);
    const isBlinking = blinkCycle > 3.44;

    // Alis ramah
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22 + yawOffset, -17);
    ctx.quadraticCurveTo(-14 + yawOffset, -21, -6 + yawOffset, -17);
    ctx.moveTo(6 + yawOffset, -17);
    ctx.quadraticCurveTo(14 + yawOffset, -21, 22 + yawOffset, -17);
    ctx.stroke();

    // Mata
    [-14, 14].forEach((ex) => {
      const mx = ex + yawOffset;
      if (isBlinking) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(mx - 6, -6);
        ctx.lineTo(mx + 6, -6);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(mx, -6, 6.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(mx + yawOffset * 0.08, -6, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(mx + 1.2, -7.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Kacamata tipis
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-14 + yawOffset, -6, 10.5, 0, Math.PI * 2);
    ctx.moveTo(-3.5 + yawOffset, -6);
    ctx.lineTo(3.5 + yawOffset, -6);
    ctx.arc(14 + yawOffset, -6, 10.5, 0, Math.PI * 2);
    ctx.stroke();

    // Hidung halus
    ctx.strokeStyle = '#c28052';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(yawOffset, -5);
    ctx.quadraticCurveTo(yawOffset + 4.5, 5, yawOffset, 8);
    ctx.stroke();

    // Mulut: senyum atau berbicara pelan saat narasi aktif
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 3;
    if (isSpeaking) {
      const mouthOpen = 3 + Math.abs(Math.sin(tSec * 8.5)) * 4.5;
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.ellipse(yawOffset, 16, 8, mouthOpen, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (happy) {
      ctx.beginPath();
      ctx.arc(yawOffset, 11, 13, 0.14 * Math.PI, 0.86 * Math.PI);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(yawOffset, 18, 5.5, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawSceneIllustration(ctx, stageBox, animKey, tSec, isPlaying, isSpeaking) {
    const smoothOsc = isPlaying ? Math.sin(tSec * 1.9) : 0.45;
    const oscSlow = isPlaying ? Math.sin(tSec * 1.15) : 0.4;
    const cx = stageBox.x + stageBox.w / 2;
    const floorY = stageBox.y + stageBox.h - 48;
    const pillY = stageBox.y + 18;

    const isDarkNightScene = animKey === 'aman_lampu';
    if (!isDarkNightScene) {
      drawRoomBackdrop(ctx, stageBox, tSec, floorY);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(stageBox.x, stageBox.y, stageBox.w, stageBox.h);
    }

    switch (animKey) {
      case 'rom_leher': {
        const yaw = smoothOsc;
        drawFriendlyPerson(ctx, cx, floorY, {
          seated: true,
          tSec,
          isSpeaking,
          headShiftX: yaw * 9,
          headTilt: yaw * 0.11,
          headYaw: yaw
        });
        drawJointHighlight(ctx, cx + yaw * 8, floorY - 244, tSec, '#ea580c', 38);
        drawCurvedGuide(ctx, cx, floorY - 262, 74, Math.PI * 1.18, Math.PI * 1.82, '#d97706');
        drawArrow(ctx, cx - 70, floorY - 260, cx - 134, floorY - 260, '#ea580c', 6);
        drawArrow(ctx, cx + 70, floorY - 260, cx + 134, floorY - 260, '#ea580c', 6);
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 4, isPlaying);
        drawBadgePill(ctx, cx, pillY, yaw >= 0 ? 'Tengok Kanan Pelan (1–4)' : 'Tengok Kiri Pelan (1–4)');
        break;
      }

      case 'rom_bahu': {
        const ang = isPlaying ? tSec * 2.1 : 0.8;
        const lift = -Math.sin(ang) * 14 - 8;
        const fwd = Math.cos(ang) * 9;
        const shY = floorY - 200;
        drawFriendlyPerson(ctx, cx, floorY, {
          seated: true,
          tSec,
          isSpeaking,
          shoulderY: lift,
          leftArm: [cx - 43 + fwd, shY + 12 + lift, cx - 64 + fwd, shY + 58 + lift, cx - 54, shY + 100],
          rightArm: [cx + 43 + fwd, shY + 12 + lift, cx + 64 + fwd, shY + 58 + lift, cx + 54, shY + 100]
        });
        drawJointHighlight(ctx, cx - 48 + fwd, shY + 8 + lift, tSec, '#ea580c', 20);
        drawJointHighlight(ctx, cx + 48 + fwd, shY + 8 + lift, tSec, '#ea580c', 20);
        drawCurvedGuide(ctx, cx - 68, shY + 6 + lift, 30, 0.25, Math.PI * 1.75, '#ea580c');
        drawCurvedGuide(ctx, cx + 68, shY + 6 + lift, 30, 0.25, Math.PI * 1.75, '#ea580c');
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 4, isPlaying);
        drawBadgePill(ctx, cx, pillY, 'Putar Kedua Bahu Pelan-Pelan');
        break;
      }

      case 'rom_siku': {
        const bend = easeInOutSine((Math.sin(tSec * 1.8) + 1) / 2);
        const shY = floorY - 200;
        const elbowX_L = cx - 64;
        const elbowX_R = cx + 64;
        const elbowY = shY + 58;
        const handX_L = elbowX_L - (1 - bend) * 58;
        const handY_L = elbowY - bend * 56;
        const handX_R = elbowX_R + (1 - bend) * 58;
        const handY_R = elbowY - bend * 56;
        drawFriendlyPerson(ctx, cx, floorY, {
          seated: true,
          tSec,
          isSpeaking,
          leftArm: [cx - 43, shY + 12, elbowX_L, elbowY, handX_L, handY_L],
          rightArm: [cx + 43, shY + 12, elbowX_R, elbowY, handX_R, handY_R]
        });
        drawJointHighlight(ctx, elbowX_L, elbowY, tSec, '#0284c7', 18);
        drawJointHighlight(ctx, elbowX_R, elbowY, tSec, '#0284c7', 18);
        drawCurvedGuide(ctx, elbowX_L, elbowY, 54, Math.PI, Math.PI * 1.48, '#0284c7');
        drawCurvedGuide(ctx, elbowX_R, elbowY, 54, -Math.PI * 0.48, 0, '#0284c7');
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 4, isPlaying);
        drawBadgePill(ctx, cx, pillY, bend > 0.5 ? 'Tekuk Siku Menyentuh Bahu' : 'Luruskan Kembali Perlahan');
        break;
      }

      case 'rom_jari': {
        const openAmt = isPlaying ? easeInOutSine((Math.sin(tSec * 2.0) + 1) / 2) : 0.85;
        const shY = floorY - 200;
        // Orang duduk utuh memperagakan kedua tangan ke depan + lingkaran Zoom jelas di samping
        drawFriendlyPerson(ctx, cx - 120, floorY, {
          seated: true,
          tSec,
          isSpeaking,
          leftArm: [cx - 163, shY + 12, cx - 178, shY + 54, cx - 140, shY + 60],
          rightArm: [cx - 77, shY + 12, cx - 62, shY + 54, cx - 44, shY + 50]
        });
        drawJointHighlight(ctx, cx - 44, shY + 50, tSec, '#0284c7', 22);

        // Lingkaran Perbesaran Tangan (jelas untuk lansia)
        const zx = cx + 145;
        const zy = floorY - 190;
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(zx, zy, 128, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.clip();

        ctx.translate(zx, zy + 16);
        if (openAmt < 0.22) {
          ctx.rotate(oscSlow * 0.3);
        }
        drawAnatomicalLimb(ctx, 0, 42, 0, 118, 36, 42, '#f6c79e', '#d99b6c');
        ctx.fillStyle = '#f6c79e';
        ctx.strokeStyle = '#d99b6c';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-34, -24, 68, 70, 24);
        ctx.fill();
        ctx.stroke();

        const fSpecs = [
          { x: -28, len: 38, w: 12, ang: -0.46 },
          { x: -14, len: 52, w: 12, ang: -0.14 },
          { x: 0, len: 58, w: 12, ang: 0 },
          { x: 14, len: 51, w: 12, ang: 0.14 },
          { x: 28, len: 42, w: 11, ang: 0.3 }
        ];
        fSpecs.forEach((fs) => {
          const curLen = 14 + openAmt * fs.len;
          ctx.save();
          ctx.translate(fs.x, -20);
          ctx.rotate(fs.ang * openAmt);
          ctx.fillStyle = '#f6c79e';
          ctx.strokeStyle = '#d99b6c';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(-fs.w / 2, -curLen, fs.w, curLen + 6, fs.w / 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();

        drawBadgePill(ctx, zx, zy + 136, 'Perbesar: Buka & Kepal Jari', '#e0f2fe', '#0369a1');
        drawBadgePill(ctx, cx, pillY, openAmt > 0.45 ? 'Buka Lebar Jari Tangan' : 'Kepalkan Lembut Tanpa Mengejan');
        break;
      }

      case 'rom_lutut': {
        const rightActive = isPlaying ? Math.sin(tSec * 0.85) >= 0 : true;
        const ext = isPlaying ? easeInOutSine(Math.abs(Math.sin(tSec * 0.85))) : 1;
        const kickL = !rightActive ? ext : 0;
        const kickR = rightActive ? ext : 0;
        const hipY = floorY - 98;
        const pCx = cx - 45;

        drawFriendlyPerson(ctx, pCx, floorY, {
          seated: true,
          tSec,
          isSpeaking,
          leftLeg: [pCx - 21, hipY, pCx - 10 + kickL * 54, hipY + 48 - kickL * 32, pCx - 10 + kickL * 114, floorY - 8 - kickL * 72],
          rightLeg: [pCx + 21, hipY, pCx + 38 + kickR * 64, hipY + 48 - kickR * 36, pCx + 38 + kickR * 128, floorY - 8 - kickR * 80]
        });
        drawJointHighlight(ctx, rightActive ? pCx + 38 + kickR * 64 : pCx - 10 + kickL * 54, hipY + 48 - (rightActive ? kickR * 36 : kickL * 32), tSec, '#0284c7', 22);
        drawArrow(ctx, pCx + 68, floorY - 38, pCx + 178, floorY - 106, '#0284c7', 6);
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 3, isPlaying);
        drawBadgePill(ctx, cx, pillY, rightActive ? 'Luruskan Kaki Kanan • Tahan 3 Detik' : 'Ganti Kaki Kiri • Tahan 3 Detik');
        break;
      }

      case 'rom_telapak': {
        const angle = smoothOsc * 0.42;
        const pCx = cx - 125;
        const hipY = floorY - 98;
        // Lansia duduk utuh di kursi + lingkaran Zoom pergelangan kaki
        drawFriendlyPerson(ctx, pCx, floorY, {
          seated: true,
          tSec,
          isSpeaking,
          rightLeg: [pCx + 21, hipY, pCx + 42, hipY + 44, pCx + 52, floorY - 18]
        });
        drawJointHighlight(ctx, pCx + 52, floorY - 18, tSec, '#ea580c', 22);

        const zx = cx + 145;
        const zy = floorY - 190;
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(zx, zy, 128, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.clip();

        drawAnatomicalLimb(ctx, zx - 46, zy - 110, zx - 46, zy + 28, 46, 32, '#334155', '#1e293b');
        ctx.translate(zx - 46, zy + 30);
        ctx.rotate(angle);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-22, -20, 140, 42, 21);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(96, 1, 15, -0.7, 0.7);
        ctx.stroke();
        ctx.restore();

        drawArrow(ctx, zx + 82, zy + 10, zx + 82, zy - 56, '#ea580c', 6);
        drawArrow(ctx, zx + 82, zy + 36, zx + 82, zy + 96, '#0284c7', 6);
        drawBadgePill(ctx, zx, zy + 136, 'Perbesar: Gerak Telapak Kaki', '#e0f2fe', '#0369a1');
        drawBadgePill(ctx, cx, pillY, angle < 0 ? 'Arahkan Jari Kaki Ke Atas ↑' : 'Arahkan Jari Kaki Ke Bawah ↓');
        break;
      }

      case 'senam_napas': {
        const inhale = isPlaying ? Math.sin(tSec * 1.1) : 0.7;
        const r = 82 + (inhale + 1) * 26;
        ctx.save();
        const aura = ctx.createRadialGradient(cx, floorY - 210, 26, cx, floorY - 210, r + 14);
        aura.addColorStop(0, 'rgba(20, 184, 166, 0.28)');
        aura.addColorStop(1, 'rgba(20, 184, 166, 0.02)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, floorY - 210, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0d9488';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();

        drawFriendlyPerson(ctx, cx, floorY, { seated: false, tSec, isSpeaking });
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 4, isPlaying);
        drawBadgePill(
          ctx,
          cx,
          pillY,
          inhale >= 0 ? 'Tarik Napas Dalam... (1 - 4)' : 'Hembuskan Pelan... (1 - 4)',
          inhale >= 0 ? '#ccfbf1' : '#fef3c7',
          inhale >= 0 ? '#0f766e' : '#92400e'
        );
        break;
      }

      case 'senam_jalan': {
        const stepL = Math.max(0, smoothOsc) * 40;
        const stepR = Math.max(0, -smoothOsc) * 40;
        const hipY = floorY - 148;
        const shY = hipY - 110 - Math.abs(smoothOsc) * 5;
        drawFriendlyPerson(ctx, cx, floorY, {
          tSec,
          isSpeaking,
          shoulderY: -Math.abs(smoothOsc) * 5,
          leftArm: [cx - 43, shY + 12, cx - 68, shY + 58 - stepR * 0.4, cx - 56, shY + 96 - stepR * 0.85],
          rightArm: [cx + 43, shY + 12, cx + 68, shY + 58 - stepL * 0.4, cx + 56, shY + 96 - stepL * 0.85],
          leftLeg: [cx - 21, hipY, cx - 34, hipY + 62 - stepL * 0.7, cx - 28, floorY - 8 - stepL],
          rightLeg: [cx + 21, hipY, cx + 34, hipY + 62 - stepR * 0.7, cx + 28, floorY - 8 - stepR]
        });
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 4, isPlaying);
        drawBadgePill(ctx, cx, pillY, 'Jalan di Tempat Pelan-Pelan');
        break;
      }

      case 'senam_angkat': {
        const up = easeInOutSine((Math.sin(tSec * 1.45) + 1) / 2);
        const shY = floorY - 258;
        const hx = 72 - up * 32;
        const hy = shY + 96 - up * 204;
        drawFriendlyPerson(ctx, cx, floorY, {
          tSec,
          isSpeaking,
          leftArm: [cx - 43, shY + 12, cx - 72, shY + 20 - up * 62, cx - hx, hy],
          rightArm: [cx + 43, shY + 12, cx + 72, shY + 20 - up * 62, cx + hx, hy]
        });
        drawArrow(ctx, cx - 118, floorY - 150, cx - 118, floorY - 300, '#ea580c', 6);
        drawArrow(ctx, cx + 118, floorY - 150, cx + 118, floorY - 300, '#ea580c', 6);
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 4, isPlaying);
        drawBadgePill(ctx, cx, pillY, up > 0.5 ? 'Angkat Tangan & Tarik Napas ↑' : 'Turunkan Pelan & Buang Napas ↓');
        break;
      }

      case 'senam_tepuk': {
        const clapPhase = easeInOutSine((Math.sin(tSec * 2.3) + 1) / 2);
        const spread = 16 + clapPhase * 96;
        const shY = floorY - 258;
        drawFriendlyPerson(ctx, cx, floorY, {
          tSec,
          isSpeaking,
          leftArm: [cx - 43, shY + 12, cx - 58 - clapPhase * 28, shY + 42, cx - spread, shY + 44],
          rightArm: [cx + 43, shY + 12, cx + 58 + clapPhase * 28, shY + 42, cx + spread, shY + 44]
        });
        if (clapPhase < 0.18) {
          ctx.save();
          ctx.fillStyle = 'rgba(250, 204, 21, 0.8)';
          ctx.beginPath();
          ctx.arc(cx, shY + 44, 28, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        drawBeatCounter(ctx, cx, floorY - 22, tSec, 4, isPlaying);
        drawBadgePill(ctx, cx, pillY, clapPhase < 0.25 ? '👏 Tepuk Tangan Gembira!' : '↔ Rentangkan Kedua Tangan');
        break;
      }

      case 'senam_pendinginan': {
        const sway = oscSlow * 6;
        drawFriendlyPerson(ctx, cx - 55, floorY, { tSec, isSpeaking, headShiftX: sway, shoulderY: 4 });
        // Meja kecil + gelas air putih segar
        ctx.save();
        ctx.fillStyle = '#92400e';
        ctx.fillRect(cx + 88, floorY - 86, 86, 12);
        ctx.fillRect(cx + 125, floorY - 74, 12, 74);
        const gGrad = ctx.createLinearGradient(cx + 108, floorY - 160, cx + 158, floorY - 86);
        gGrad.addColorStop(0, '#e0f2fe');
        gGrad.addColorStop(1, '#38bdf8');
        ctx.fillStyle = gGrad;
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(cx + 108, floorY - 158, 48, 72, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0369a1';
        ctx.font = 'bold 18px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Minum Air', cx + 132, floorY - 172);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Selesai! Lemaskan Badan & Tersenyum', '#dcfce7', '#166534');
        break;
      }

      case 'ht_periksa': {
        ctx.save();
        // Tensimeter digital besar & jelas di kiri + kotak obat di kanan
        const cardY = stageBox.y + 84;
        ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(stageBox.x + 36, cardY, 310, 340, 22);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        ctx.fillStyle = '#ecfdf5';
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(stageBox.x + 58, cardY + 26, 266, 150, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#14532d';
        ctx.font = 'bold 52px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('120 / 80', stageBox.x + 191, cardY + 98);
        ctx.font = 'bold 20px "Segoe UI", sans-serif';
        ctx.fillStyle = '#15803d';
        ctx.fillText('TENSI NORMAL (mmHg)', stageBox.x + 191, cardY + 140);

        const pulseR = 16 + Math.abs(Math.sin(tSec * 3.2)) * 5;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(stageBox.x + 106, cardY + 230, pulseR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 22px "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Detak: 76 x/menit', stageBox.x + 136, cardY + 238);

        ctx.fillStyle = '#0f766e';
        ctx.font = 'bold 20px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Rutin Cek di Posbindu', stageBox.x + 191, cardY + 302);

        // Kotak Obat Harian Pagi & Malam
        const medX = stageBox.x + 374;
        ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#eff6ff';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(medX, cardY + 20, 310, 300, 22);
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        ctx.fillStyle = '#1e3a8a';
        ctx.font = 'bold 22px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Jadwal Obat Teratur', medX + 155, cardY + 66);

        [
          { y: cardY + 104, color: '#f59e0b', label: '☀️ Pagi (Sesudah Makan)' },
          { y: cardY + 178, color: '#2563eb', label: '🌙 Malam (Sebelum Tidur)' }
        ].forEach((row) => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(medX + 24, row.y - 12, 262, 54, 14);
          ctx.fill();
          ctx.fillStyle = row.color;
          ctx.beginPath();
          ctx.roundRect(medX + 36, row.y + 4, 46, 22, 11);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.roundRect(medX + 59, row.y + 4, 23, 22, [0, 11, 11, 0]);
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.font = 'bold 17px "Segoe UI", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(row.label, medX + 94, row.y + 21);
        });

        drawCheckBadge(ctx, medX + 286, cardY + 34, 24);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Rutin Cek Tensi & Minum Obat Tiap Hari');
        break;
      }

      case 'ht_garam': {
        const cardY = stageBox.y + 84;
        ctx.save();
        // Kiri: BOLEH (1 Sendok Teh)
        ctx.fillStyle = '#f0fdf4';
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(stageBox.x + 34, cardY, 312, 340, 22);
        ctx.fill();
        ctx.stroke();

        const sx = stageBox.x + 150;
        const sy = cardY + 114;
        const spoonGrad = ctx.createLinearGradient(sx - 50, sy - 20, sx + 110, sy + 20);
        spoonGrad.addColorStop(0, '#cbd5e1');
        spoonGrad.addColorStop(1, '#64748b');
        ctx.fillStyle = spoonGrad;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 48, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(sx + 40, sy - 6, 86, 12, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy - 4, 22, Math.PI, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#14532d';
        ctx.font = 'bold 22px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Batas Garam Harian:', stageBox.x + 190, cardY + 218);
        ctx.font = 'bold 30px "Segoe UI", sans-serif';
        ctx.fillText('1 Sendok Teh', stageBox.x + 190, cardY + 260);
        ctx.font = '600 17px "Segoe UI", sans-serif';
        ctx.fillText('Pakai bumbu alami & rempah', stageBox.x + 190, cardY + 300);
        drawCheckBadge(ctx, stageBox.x + 320, cardY + 22, 24);

        // Kanan: KURANGI makanan asin
        const rx = stageBox.x + 374;
        ctx.fillStyle = '#fef2f2';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(rx, cardY, 312, 340, 22);
        ctx.fill();
        ctx.stroke();

        // Gambar mangkuk mi & ikan asin sederhana yang jelas
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(rx + 156, cardY + 96, 44, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.roundRect(rx + 106, cardY + 88, 100, 14, 7);
        ctx.fill();

        ctx.fillStyle = '#7f1d1d';
        ctx.font = 'bold 24px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HINDARI / KURANGI:', rx + 156, cardY + 188);
        ctx.font = 'bold 22px "Segoe UI", sans-serif';
        ctx.fillText('• Ikan Asin', rx + 156, cardY + 230);
        ctx.fillText('• Mi Instan', rx + 156, cardY + 266);
        ctx.fillText('• Acar & Kerupuk Asin', rx + 156, cardY + 302);
        drawCrossMark(ctx, rx + 286, cardY + 24, 24);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Batasi Garam agar Tekanan Darah Stabil');
        break;
      }

      case 'ht_buah': {
        const bob = smoothOsc * 6;
        const tblY = floorY - 30;
        ctx.save();
        // Meja kayu penyaji buah
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.roundRect(stageBox.x + 44, tblY - 40, stageBox.w - 88, 34, 12);
        ctx.fill();

        // 1. Pepaya segar
        const px = stageBox.x + 155;
        const py = tblY - 145 + bob;
        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(px, py, 58, 82, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fed7aa';
        ctx.beginPath();
        ctx.ellipse(px, py, 28, 48, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        [[-7, -14], [8, -6], [-4, 10], [6, 22], [0, 0]].forEach(([bx, by]) => {
          ctx.beginPath();
          ctx.arc(px + bx, py + by, 4, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#7c2d12';
        ctx.font = 'bold 24px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Pepaya', px, tblY + 26);

        // 2. Pisang matang
        const bnx = stageBox.x + 360;
        const bny = tblY - 180 - bob;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 30;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(bnx, bny, 62, 0.25 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bnx, bny, 62, 0.25 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = '#713f12';
        ctx.fillText('Pisang', bnx, tblY + 26);

        // 3. Sayur Hijau Segar
        const sx = stageBox.x + 560;
        const sy = tblY - 140 + bob;
        [0, -24, 24].forEach((ox, idx) => {
          ctx.fillStyle = idx === 1 ? '#16a34a' : '#22c55e';
          ctx.beginPath();
          ctx.ellipse(sx + ox * 0.55, sy + (idx === 0 ? -10 : 8), 32, 50, ox * 0.02, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#14532d';
        ctx.fillText('Sayur Hijau', sx, tblY + 26);
        drawCheckBadge(ctx, stageBox.x + stageBox.w - 64, stageBox.y + 92, 24);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Makan Buah & Sayur Segar Setiap Hari', '#dcfce7', '#166534');
        break;
      }

      case 'ht_tenang': {
        const ring = 84 + Math.abs(oscSlow) * 34;
        ctx.save();
        const calmGrad = ctx.createRadialGradient(cx, floorY - 210, 18, cx, floorY - 210, ring);
        calmGrad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
        calmGrad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
        ctx.fillStyle = calmGrad;
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cx, floorY - 210, ring, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawFriendlyPerson(ctx, cx, floorY, { seated: true, tSec, isSpeaking });
        drawBadgePill(ctx, cx, pillY, 'Duduk Tenang 15 Menit & Tidur Cukup', '#e0f2fe', '#0369a1');
        break;
      }

      case 'gizi_sayur_buah':
      case 'gizi_karbo':
      case 'gizi_lauk': {
        const focusIdx = animKey === 'gizi_sayur_buah' ? [0, 1] : animKey === 'gizi_karbo' ? [2] : [3];
        const py = stageBox.y + 286;
        ctx.save();
        ctx.translate(cx, py);
        ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(0, 0, 184, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#0f766e';
        ctx.stroke();

        const slices = [
          { start: -Math.PI / 2, end: 0, color: '#bbf7d0', label: 'Sayur', sub: 'Bayam / Sop', lx: 66, ly: -52, tc: '#14532d' },
          { start: 0, end: Math.PI / 2, color: '#fecaca', label: 'Buah', sub: 'Pepaya / Apel', lx: 66, ly: 58, tc: '#7f1d1d' },
          { start: Math.PI / 2, end: Math.PI, color: '#fef08a', label: 'Pokok', sub: 'Nasi / Ubi', lx: -68, ly: 58, tc: '#78350f' },
          { start: Math.PI, end: Math.PI * 1.5, color: '#bfdbfe', label: 'Lauk', sub: 'Ikan / Tempe', lx: -68, ly: -52, tc: '#1e3a8a' }
        ];

        slices.forEach((s, idx) => {
          const active = focusIdx.includes(idx);
          const r = active ? 166 + smoothOsc * 5 : 148;
          ctx.save();
          ctx.globalAlpha = active ? 1 : 0.42;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r, s.start, s.end);
          ctx.closePath();
          ctx.fillStyle = s.color;
          ctx.fill();
          ctx.strokeStyle = active ? '#0f766e' : '#ffffff';
          ctx.lineWidth = active ? 6 : 3;
          ctx.stroke();

          ctx.fillStyle = s.tc;
          ctx.font = active ? 'bold 26px "Segoe UI", sans-serif' : 'bold 20px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(s.label, s.lx, s.ly);
          ctx.font = active ? '600 16px "Segoe UI", sans-serif' : '600 13px "Segoe UI", sans-serif';
          ctx.fillText(s.sub, s.lx, s.ly + 24);
          ctx.restore();
        });
        ctx.restore();

        const pillMsg = animKey === 'gizi_sayur_buah'
          ? '1/2 Piring: Sayur Hijau & Buah Segar'
          : animKey === 'gizi_karbo'
            ? '1/4 Piring: Nasi Secukupnya / Ubi'
            : '1/4 Piring: Ikan, Tahu, Tempe, Telur';
        drawBadgePill(ctx, cx, pillY, pillMsg);
        break;
      }

      case 'gizi_air': {
        const cardY = stageBox.y + 84;
        ctx.save();
        // Kiri: 8 gelas air
        ctx.fillStyle = '#f0f9ff';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(stageBox.x + 34, cardY, 344, 340, 22);
        ctx.fill();
        ctx.stroke();

        for (let i = 0; i < 8; i += 1) {
          const gx = stageBox.x + 62 + (i % 4) * 76;
          const gy = i < 4 ? cardY + 34 : cardY + 148;
          const wave = Math.sin(tSec * 2.5 + i) * 3;
          ctx.fillStyle = '#e0f2fe';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(gx, gy, 52, 82, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.roundRect(gx + 4, gy + 24 + wave, 44, 54 - wave, 5);
          ctx.fill();
        }
        ctx.fillStyle = '#0369a1';
        ctx.font = 'bold 23px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('6–8 Gelas Air Putih / Hari', stageBox.x + 206, cardY + 306);

        // Kanan: Kurangi gorengan & manis
        const rx = stageBox.x + 402;
        ctx.fillStyle = '#fef2f2';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(rx, cardY, 284, 340, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7f1d1d';
        ctx.font = 'bold 25px "Segoe UI", sans-serif';
        ctx.fillText('KURANGI:', rx + 142, cardY + 86);
        ctx.font = 'bold 22px "Segoe UI", sans-serif';
        ctx.fillText('• Gorengan', rx + 142, cardY + 148);
        ctx.fillText('• Santan Kental', rx + 142, cardY + 198);
        ctx.fillText('• Teh / Sirup Manis', rx + 142, cardY + 248);
        drawCrossMark(ctx, rx + 258, cardY + 26, 24);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Minum Air Putih Cukup & Kurangi Minyak/Gula');
        break;
      }

      case 'aman_mandi': {
        const boxX = stageBox.x + 68;
        const boxY = stageBox.y + 84;
        const boxW = stageBox.w - 136;
        const boxH = 344;
        ctx.save();
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 22);
        ctx.fill();
        ctx.stroke();

        // Dinding keramik kamar mandi bersih
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        for (let tx = boxX + 70; tx < boxX + boxW; tx += 70) {
          ctx.beginPath();
          ctx.moveTo(tx, boxY);
          ctx.lineTo(tx, boxY + boxH);
          ctx.stroke();
        }
        for (let ty = boxY + 70; ty < boxY + boxH; ty += 70) {
          ctx.beginPath();
          ctx.moveTo(boxX, ty);
          ctx.lineTo(boxX + boxW, ty);
          ctx.stroke();
        }

        // Pegangan tangan stainless kokoh
        ctx.fillStyle = '#475569';
        ctx.fillRect(boxX + 46, boxY + 92, 20, 30);
        ctx.fillRect(boxX + 246, boxY + 92, 20, 30);
        const barGrad = ctx.createLinearGradient(boxX + 54, boxY + 96, boxX + 54, boxY + 116);
        barGrad.addColorStop(0, '#e2e8f0');
        barGrad.addColorStop(0.5, '#94a3b8');
        barGrad.addColorStop(1, '#475569');
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(boxX + 54, boxY + 98, 204, 20, 10);
        ctx.fill();

        ctx.fillStyle = '#0369a1';
        ctx.font = 'bold 21px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Pegangan Dinding Kuat', boxX + 156, boxY + 156);

        // Keset karet anti-licin
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.roundRect(boxX + 310, boxY + 216, 224, 72, 14);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 21px "Segoe UI", sans-serif';
        ctx.fillText('Keset Anti-Licin', boxX + 422, boxY + 260);
        drawCheckBadge(ctx, boxX + boxW - 34, boxY + 34, 25);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Pasang Pegangan & Keset Anti-Licin');
        break;
      }

      case 'aman_lampu': {
        const glow = 48 + Math.abs(smoothOsc) * 14;
        const boxX = stageBox.x + 68;
        const boxY = stageBox.y + 84;
        const boxW = stageBox.w - 136;
        const boxH = 344;
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 22);
        ctx.fill();

        const grad = ctx.createRadialGradient(cx, boxY + 84, 16, cx, boxY + 165, 240);
        grad.addColorStop(0, 'rgba(253, 224, 71, 0.96)');
        grad.addColorStop(1, 'rgba(253, 224, 71, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(boxX, boxY, boxW, boxH);

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx, boxY);
        ctx.lineTo(cx, boxY + 62);
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, boxY + 86, glow * 0.68, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Lampu Terang Menuju Kamar Mandi', cx, boxY + 292);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Nyalakan Lampu Terang Saat Malam');
        break;
      }

      case 'aman_lantai': {
        const boxX = stageBox.x + 68;
        const boxY = stageBox.y + 84;
        const boxW = stageBox.w - 136;
        const boxH = 344;
        ctx.save();
        ctx.fillStyle = '#f0fdf4';
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 22);
        ctx.fill();
        ctx.stroke();

        drawArrow(ctx, boxX + 120, boxY + 266, boxX + 120, boxY + 62, '#16a34a', 10);
        drawArrow(ctx, boxX + 240, boxY + 266, boxX + 240, boxY + 62, '#16a34a', 10);
        drawCheckBadge(ctx, boxX + 180, boxY + 164, 34);

        // Kabel di lantai disilang
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(boxX + 368, boxY + 172);
        ctx.bezierCurveTo(boxX + 420, boxY + 120, boxX + 425, boxY + 230, boxX + 492, boxY + 184);
        ctx.stroke();
        drawCrossMark(ctx, boxX + 430, boxY + 178, 36);

        ctx.fillStyle = '#14532d';
        ctx.font = 'bold 24px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Jalur Jalan Bersih Tanpa Kabel & Barang', cx, boxY + 314);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Rapikan Kabel & Karpet di Lantai');
        break;
      }

      case 'aman_berdiri':
      default: {
        const bedX = stageBox.x + 58;
        ctx.save();
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(bedX, floorY - 102, 230, 102, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(bedX + 14, floorY - 122, 74, 28, 10);
        ctx.fill();
        ctx.restore();

        drawFriendlyPerson(ctx, bedX + 166, floorY, { seated: true, showChair: false, tSec, isSpeaking });

        const infoX = stageBox.x + 368;
        ctx.save();
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(infoX, stageBox.y + 98, 294, 288, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 25px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('1. Duduk Dulu', infoX + 147, stageBox.y + 162);
        ctx.fillText('   30 Detik', infoX + 147, stageBox.y + 196);
        ctx.fillText('2. Baru Berdiri', infoX + 147, stageBox.y + 258);
        ctx.fillText('3. Sandal Kesat', infoX + 147, stageBox.y + 320);
        ctx.restore();
        drawBadgePill(ctx, cx, pillY, 'Bangun Pelan & Pakai Sandal Kesat');
        break;
      }
    }
  }

  function formatMinSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function buildTimeline(steps) {
    let cursor = 0;
    const segments = steps.map((s, idx) => {
      const audioDur = Number(s.audioDur) || Math.max(8, Math.round(String(s.narasi || s.layarTeks || '').length * 0.08));
      const jedaDetik = Number(s.jedaDetik) || 5;
      const duration = audioDur + jedaDetik;
      const startSec = cursor;
      const endSec = cursor + duration;
      cursor = endSec;
      return {
        idx,
        step: s,
        audioDur,
        jedaDetik,
        duration,
        startSec,
        endSec
      };
    });
    return { segments, totalDuration: Math.max(1, cursor) };
  }

  function resolveTimeState(timeline, timeSec) {
    const t = Math.max(0, Math.min(timeline.totalDuration, Number(timeSec) || 0));
    const segs = timeline.segments;
    if (segs.length === 0) {
      return { stepIdx: 0, phase: 'narrate', audioOffset: 0, practiceLeftSec: 0, seg: null };
    }
    let seg = segs[segs.length - 1];
    for (let i = 0; i < segs.length; i += 1) {
      if (t < segs[i].endSec - 0.01 || i === segs.length - 1) {
        seg = segs[i];
        break;
      }
    }
    const offsetInStep = Math.max(0, t - seg.startSec);
    if (offsetInStep < seg.audioDur) {
      return {
        stepIdx: seg.idx,
        phase: 'narrate',
        audioOffset: offsetInStep,
        practiceLeftSec: 0,
        seg
      };
    }
    return {
      stepIdx: seg.idx,
      phase: 'practice',
      audioOffset: seg.audioDur,
      practiceLeftSec: Math.max(0, seg.endSec - t),
      seg
    };
  }

  function drawAnimatedFrame(ctx, w, h, video, stepIdx, steps, tSec, state) {
    const step = steps[stepIdx] || {};
    const totalSteps = Math.max(1, steps.length);
    const { isPlaying, phase, practiceLeftSec, currentTimeSec = 0, totalDuration = 1, playbackRate = 1.0, segments = [], audioNarrate = true } = state;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#f0fdfa');
    bgGrad.addColorStop(1, '#dcfce7');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Header Bar atas (72px)
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, w, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${video?.kategori || 'Panduan Sehat Lansia'}`, 28, 46);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 25px "Segoe UI", sans-serif';
    const rateLabel = playbackRate !== 1 ? ` • ${playbackRate}x` : '';
    ctx.fillText(`Langkah ${stepIdx + 1} dari ${totalSteps}${rateLabel}`, w - 28, 46);
    ctx.textAlign = 'left';

    // Kartu Animasi Besar Kiri (720 x 536)
    const stageBox = { x: 24, y: 92, w: 720, h: 536 };
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(stageBox.x, stageBox.y, stageBox.w, stageBox.h, 22);
    ctx.fill();
    ctx.stroke();
    ctx.clip();
    const isSpeaking = isPlaying && phase === 'narrate' && audioNarrate;
    drawSceneIllustration(ctx, stageBox, step.animKey || video?.urlOrPreset || 'ht_periksa', tSec, isPlaying, isSpeaking);
    ctx.restore();

    // Kartu Penjelasan Besar Kanan (492 x 536)
    const boxX = 764;
    const boxY = 92;
    const boxW = w - boxX - 24;
    const boxH = 536;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 22);
    ctx.fill();
    ctx.stroke();

    drawBadgePill(
      ctx,
      boxX + 24,
      boxY + 24,
      `LANGKAH ${stepIdx + 1} • ${step.hitungan || 'Ikuti Pelan'}`,
      '#ccfbf1',
      '#0f766e',
      'left'
    );

    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 31px "Segoe UI", sans-serif';
    const titleLines = wrapCanvasText(ctx, step.judulLangkah || `Langkah ${stepIdx + 1}`, boxW - 48);
    titleLines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, boxX + 24, boxY + 114 + idx * 38);
    });

    const bodyStartY = boxY + 126 + Math.min(2, titleLines.length) * 38;
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 27px "Segoe UI", sans-serif';
    const bodyLines = wrapCanvasText(ctx, step.layarTeks || '', boxW - 48);
    bodyLines.slice(0, 5).forEach((ln, idx) => {
      ctx.fillText(ln, boxX + 24, bodyStartY + idx * 38);
    });

    const statusY = boxY + boxH - 90;
    const statusBg = !isPlaying ? '#f1f5f9' : phase === 'practice' ? '#fef3c7' : '#dcfce7';
    const statusFg = !isPlaying ? '#334155' : phase === 'practice' ? '#92400e' : '#166534';
    ctx.fillStyle = statusBg;
    ctx.beginPath();
    ctx.roundRect(boxX + 22, statusY, boxW - 44, 64, 16);
    ctx.fill();
    ctx.fillStyle = statusFg;
    ctx.font = 'bold 21px "Segoe UI", sans-serif';
    const statusMsg = !isPlaying
      ? '⏸ Dijeda — Tekan Putar di bawah'
      : phase === 'practice'
        ? `⏱️ Ikuti Gerakan... (${Math.max(1, Math.ceil(practiceLeftSec))} detik)`
        : '🔊 Dengarkan Suara Panduan...';
    ctx.fillText(statusMsg, boxX + 40, statusY + 40);
    ctx.restore();

    // Footer Progress Bar (76px)
    ctx.fillStyle = '#042f2e';
    ctx.fillRect(0, h - 76, w, 76);

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    const footerStatus = isPlaying
      ? `▶ ${step.judulLangkah || video?.judul || ''}`
      : `⏸ ${step.judulLangkah || 'Siap Diputar'}`;
    ctx.fillText(footerStatus, 28, h - 40);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${formatMinSec(currentTimeSec)} / ${formatMinSec(totalDuration)}`, w - 28, h - 40);
    ctx.textAlign = 'left';

    const barX = 28;
    const barY = h - 22;
    const barW = w - 56;
    const pct = Math.max(0, Math.min(1, currentTimeSec / Math.max(1, totalDuration)));
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 11, 5.5);
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(12, barW * pct), 11, 5.5);
    ctx.fill();

    ctx.fillStyle = '#042f2e';
    segments.slice(1).forEach((seg) => {
      const mx = barX + (seg.startSec / Math.max(1, totalDuration)) * barW;
      ctx.fillRect(mx - 2, barY - 1, 4, 13);
    });
  }

  async function render(container, ctx, params = {}) {
    const lid = ctx?.session?.userId;
    let activeTab = 'video';
    let selectedVideoId = params.selectedVideoId || null;
    let viewMode = params.selectedVideoId ? 'watch' : 'browse'; // 'browse' | 'watch'
    let searchQuery = '';
    let activeCategory = 'SEMUA';
    let activeMusicId = null;
    let localMediaUrl = null;
    let uploadedBlobUrl = null;
    let sleepTimerHandle = null;

    let currentTimeSec = 0;
    let stepIdx = 0;
    let videoPlaying = false;
    let audioNarrate = true;
    let voiceGain = NS.audio.getVoiceGain ? NS.audio.getVoiceGain() : 1.65;
    let playbackRate = 1.0;
    let skipSeconds = 10;
    let playPhase = 'narrate';
    let practiceLeftSec = 0;
    let rafId = null;
    let lastFrameMs = null;
    let playToken = 0;
    let activeAudioStepIdx = -1;

    const mediaList = await NS.db.getAll('edukasi_media');
    const videos = mediaList.filter(
      (m) => m.tipe === 'video' && (!m.targetLansiaId || m.targetLansiaId === 'all' || m.targetLansiaId === lid)
    );
    const musics = mediaList.filter((m) => m.tipe === 'musik');
    if (selectedVideoId && !videos.some((v) => v.id === selectedVideoId)) {
      selectedVideoId = videos[0] ? videos[0].id : null;
    }

    const categories = [
      ...(NS.seed?.EDU_CATEGORIES || []),
      ...videos.map((v) => v.kategori).filter(Boolean)
    ].filter((v, idx, arr) => arr.indexOf(v) === idx);

    const getActiveVideo = () => videos.find((v) => v.id === selectedVideoId) || videos[0];

    const preloadVideoAssets = (video) => {
      if (!video || typeof NS.audio?.preloadVoiceClips !== 'function') return;
      const urls = [];
      getVideoSteps(video).forEach((s) => {
        if (s && s.audioUrl) urls.push(s.audioUrl);
      });
      if (video.audioSelesaiUrl) urls.push(video.audioSelesaiUrl);
      if (urls.length > 0) {
        NS.audio.preloadVoiceClips(urls);
      }
    };

    // Pre-warm audio klip pertama & selesai saat masuk halaman Edukasi agar pemutaran langsung lancar
    if (typeof NS.audio?.preloadVoiceClips === 'function') {
      const warmUrls = [];
      videos.forEach((v) => {
        const st = getVideoSteps(v);
        if (st[0] && st[0].audioUrl) warmUrls.push(st[0].audioUrl);
        if (v.audioSelesaiUrl) warmUrls.push(v.audioSelesaiUrl);
      });
      if (warmUrls.length > 0) {
        setTimeout(() => NS.audio.preloadVoiceClips(warmUrls), 150);
      }
    }

    const revokeUploadedUrl = () => {
      if (uploadedBlobUrl) {
        try { URL.revokeObjectURL(uploadedBlobUrl); } catch (_e) {}
        uploadedBlobUrl = null;
      }
    };

    const stopVideoPlayer = ({ resetTime = false } = {}) => {
      videoPlaying = false;
      playToken += 1;
      activeAudioStepIdx = -1;
      lastFrameMs = null;
      NS.audio.stopSpeech();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (resetTime) {
        currentTimeSec = 0;
        stepIdx = 0;
        playPhase = 'narrate';
        practiceLeftSec = 0;
      }
    };

    const pauseVideoPlayer = () => {
      videoPlaying = false;
      playToken += 1;
      lastFrameMs = null;
      NS.audio.pauseVoiceClip();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (_e) {}
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const syncControlsDom = (video) => {
      if (!video) return;
      const tl = buildTimeline(getVideoSteps(video));
      const toggleEl = container.querySelector('#btn-vid-toggle');
      if (toggleEl) {
        toggleEl.textContent = videoPlaying
          ? '⏸ Jeda Video'
          : (currentTimeSec > 0.5 && currentTimeSec < tl.totalDuration - 0.5 ? '▶ Lanjutkan Video' : '▶ Putar Video + Suara');
      }
      const voiceEl = container.querySelector('#btn-vid-voice');
      if (voiceEl) {
        voiceEl.textContent = audioNarrate ? '🔊 Suara Aktif' : '🔇 Suara Bisu';
      }
      const gainSliderEl = container.querySelector('#rng-vid-gain');
      if (gainSliderEl) gainSliderEl.value = String(voiceGain);
      const gainLabelEl = container.querySelector('#lbl-vid-gain');
      if (gainLabelEl) gainLabelEl.textContent = `${Math.round(voiceGain * 100)}%`;
      container.querySelectorAll('[data-vid-gain]').forEach((gb) => {
        const gVal = Number(gb.getAttribute('data-vid-gain'));
        const active = Math.abs(voiceGain - gVal) < 0.15;
        gb.classList.toggle('btn-accent', active);
        gb.classList.toggle('btn-secondary', !active);
      });
      container.querySelectorAll('[data-speed]').forEach((sb) => {
        const rVal = Number(sb.getAttribute('data-speed'));
        const active = Math.abs(playbackRate - rVal) < 0.01;
        sb.classList.toggle('btn-accent', active);
        sb.classList.toggle('btn-secondary', !active);
      });
      updateTimelineDom(video);
    };

    const updateTimelineDom = (video) => {
      const steps = getVideoSteps(video);
      const timeline = buildTimeline(steps);
      const seekEl = container.querySelector('#edu-seek-slider');
      const timeLabelEl = container.querySelector('#edu-time-label');
      if (seekEl && document.activeElement !== seekEl) {
        seekEl.max = String(timeline.totalDuration.toFixed(2));
        seekEl.value = String(currentTimeSec.toFixed(2));
      }
      if (timeLabelEl) {
        timeLabelEl.textContent = `${formatMinSec(currentTimeSec)} / ${formatMinSec(timeline.totalDuration)}`;
      }
      container.querySelectorAll('[data-jump-step]').forEach((li) => {
        const idx = Number(li.getAttribute('data-jump-step'));
        if (idx === stepIdx) {
          li.style.fontWeight = '800';
          li.style.color = '#fef08a';
          li.style.opacity = '1';
        } else {
          li.style.fontWeight = '500';
          li.style.color = '#ffffff';
          li.style.opacity = '0.9';
        }
      });
    };

    const syncAudioForCurrentTime = (video, forceStart = false) => {
      if (!video) return;
      const steps = getVideoSteps(video);
      const timeline = buildTimeline(steps);
      const resolved = resolveTimeState(timeline, currentTimeSec);

      stepIdx = resolved.stepIdx;
      playPhase = resolved.phase;
      practiceLeftSec = resolved.practiceLeftSec;

      if (!videoPlaying) return;

      const myToken = playToken;
      const step = steps[stepIdx];
      if (!step) return;

      const clipSource = step.audioBlob || step.audioUrl;

      if (playPhase === 'narrate') {
        if (forceStart || activeAudioStepIdx !== stepIdx) {
          activeAudioStepIdx = stepIdx;
          if (clipSource) {
            NS.audio.playVoiceClip(clipSource, {
              offsetSec: resolved.audioOffset,
              rate: playbackRate,
              muted: !audioNarrate,
              onLoadedDuration: (realDur) => {
                if (realDur > 0 && Math.abs((step.audioDur || 0) - realDur) > 0.4) {
                  step.audioDur = Number(realDur.toFixed(2));
                }
              },
              onEnded: () => {
                if (!videoPlaying || myToken !== playToken) return;
                const latestTl = buildTimeline(getVideoSteps(video));
                const seg = latestTl.segments[stepIdx];
                if (seg) {
                  currentTimeSec = seg.startSec + seg.audioDur;
                  playPhase = 'practice';
                  practiceLeftSec = seg.jedaDetik;
                  activeAudioStepIdx = -1;
                }
              },
              onError: () => {
                if (!videoPlaying || myToken !== playToken) return;
                const st = NS.audio.getVoiceStatus();
                if (audioNarrate && st.hasIndonesian) {
                  NS.audio.speak(step.narasi || step.layarTeks, {
                    rate: Math.max(0.85, Math.min(1.25, playbackRate * 0.94)),
                    silentIfUnavailable: true
                  });
                }
              }
            });
          } else {
            const st = NS.audio.getVoiceStatus();
            if (audioNarrate && st.hasIndonesian) {
              NS.audio.speak(step.narasi || step.layarTeks, {
                rate: Math.max(0.85, Math.min(1.25, playbackRate * 0.94)),
                silentIfUnavailable: true
              });
            }
          }
        }
      } else if (activeAudioStepIdx !== -1) {
        activeAudioStepIdx = -1;
        NS.audio.pauseVoiceClip();
      }
    };

    const finishVideoPlayback = (video) => {
      const steps = getVideoSteps(video);
      const timeline = buildTimeline(steps);
      stopVideoPlayer({ resetTime: false });
      currentTimeSec = timeline.totalDuration;
      stepIdx = Math.max(0, steps.length - 1);
      playPhase = 'practice';
      practiceLeftSec = 0;

      if (audioNarrate && video?.audioSelesaiUrl) {
        NS.audio.playVoiceClip(video.audioSelesaiUrl, { rate: playbackRate, muted: false });
      } else {
        NS.audio.playFinishCue();
      }
      NS.ui.toast('Semua gerakan selesai! Bagus sekali Bapak dan Ibu.', 'success');
      draw();
    };

    const seekTo = (targetSec, { autoResume = false } = {}) => {
      const video = getActiveVideo();
      if (!video) return;
      const steps = getVideoSteps(video);
      const timeline = buildTimeline(steps);
      currentTimeSec = Math.max(0, Math.min(timeline.totalDuration - 0.05, Number(targetSec) || 0));
      const resolved = resolveTimeState(timeline, currentTimeSec);
      stepIdx = resolved.stepIdx;
      playPhase = resolved.phase;
      practiceLeftSec = resolved.practiceLeftSec;

      if (autoResume && !videoPlaying) {
        videoPlaying = true;
      }
      playToken += 1;
      activeAudioStepIdx = -1;
      lastFrameMs = null;

      if (videoPlaying) {
        syncAudioForCurrentTime(video, true);
        startCanvasLoop(video);
      } else {
        NS.audio.pauseVoiceClip();
        startCanvasLoop(video);
      }
      updateTimelineDom(video);
    };

    const startCanvasLoop = (video) => {
      if (rafId) cancelAnimationFrame(rafId);
      const canvas = container.querySelector('#edu-video-canvas');
      if (!canvas) return;
      const c2d = canvas.getContext('2d');
      const steps = getVideoSteps(video);

      const renderFrame = (animSec) => {
        const tl = buildTimeline(steps);
        const resolved = resolveTimeState(tl, currentTimeSec);
        stepIdx = resolved.stepIdx;
        playPhase = resolved.phase;
        practiceLeftSec = resolved.practiceLeftSec;

        drawAnimatedFrame(c2d, canvas.width, canvas.height, video, stepIdx, steps, animSec, {
          isPlaying: videoPlaying,
          phase: playPhase,
          practiceLeftSec,
          currentTimeSec,
          totalDuration: tl.totalDuration,
          playbackRate,
          segments: tl.segments,
          audioNarrate
        });
      };

      const loop = (ts) => {
        if (!document.body.contains(canvas)) {
          stopVideoPlayer();
          revokeUploadedUrl();
          return;
        }
        if (videoPlaying) {
          const dt = lastFrameMs === null ? 0 : Math.min(0.25, (ts - lastFrameMs) / 1000);
          lastFrameMs = ts;

          const tl = buildTimeline(steps);
          const curSeg = tl.segments[stepIdx];
          const clipTime = NS.audio.getVoiceClipTime();
          const hasClip = Boolean(curSeg && (curSeg.step.audioBlob || curSeg.step.audioUrl));

          if (playPhase === 'narrate' && hasClip && clipTime && !clipTime.paused && clipTime.duration > 0) {
            currentTimeSec = Math.min(curSeg.startSec + curSeg.audioDur, curSeg.startSec + clipTime.currentTime);
          } else {
            currentTimeSec += dt * playbackRate;
          }

          if (currentTimeSec >= tl.totalDuration) {
            finishVideoPlayback(video);
            return;
          }

          const beforeStep = stepIdx;
          const beforePhase = playPhase;
          const resolved = resolveTimeState(tl, currentTimeSec);
          if (resolved.stepIdx !== beforeStep || resolved.phase !== beforePhase) {
            syncAudioForCurrentTime(video, resolved.stepIdx !== beforeStep);
          }
          updateTimelineDom(video);
        }

        renderFrame(ts / 1000);
        if (videoPlaying) {
          rafId = requestAnimationFrame(loop);
        }
      };

      renderFrame(0.6 + currentTimeSec);
      if (videoPlaying) {
        lastFrameMs = null;
        rafId = requestAnimationFrame(loop);
      }
    };

    const draw = () => {
      const selectedVideo = viewMode === 'watch' ? getActiveVideo() : null;
      revokeUploadedUrl();
      if (selectedVideo && selectedVideo.sumber === 'upload' && selectedVideo.videoBlob instanceof Blob) {
        uploadedBlobUrl = URL.createObjectURL(selectedVideo.videoBlob);
      }

      const steps = selectedVideo ? getVideoSteps(selectedVideo) : [];
      const timeline = selectedVideo ? buildTimeline(steps) : { segments: [], totalDuration: 0 };
      if (stepIdx >= steps.length) stepIdx = 0;
      const audioState = NS.audio.getState();
      const hasCustomOfficerVoice = Boolean(selectedVideo && steps.some((s) => Boolean(s.audioBlob)));

      const filteredVideos = videos.filter((v) => {
        const matchCat = activeCategory === 'SEMUA' || v.kategori === activeCategory;
        if (!matchCat) return false;
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return `${v.judul} ${v.kategori} ${v.deskripsi || ''} ${v.hasilEdukasi || ''}`.toLowerCase().includes(q);
      });

      const relatedVideos = selectedVideo
        ? videos
            .filter((v) => v.id !== selectedVideo.id)
            .sort((a, b) => (a.kategori === selectedVideo.kategori ? -1 : 1) - (b.kategori === selectedVideo.kategori ? -1 : 1))
        : [];

      container.innerHTML = `
        <div class="stack-lg">
          <div>
            <h1 style="margin:0;font-size:var(--text-2xl);">Edukasi Kesehatan Lansia</h1>
            <p style="margin:4px 0 0;color:var(--color-text-secondary);">
              Tonton video edukasi kesehatan dengan suara Bahasa Indonesia yang jelas, atau dengarkan musik penenang.
            </p>
          </div>

          <div class="tab-bar" style="width:100%;">
            <button type="button" class="tab-btn ${activeTab === 'video' ? 'active' : ''}" data-ed-tab="video" style="flex:1;">
              ${NS.icons.withLabel('video', `Video Edukasi (${videos.length})`, 20)}
            </button>
            <button type="button" class="tab-btn ${activeTab === 'musik' ? 'active' : ''}" data-ed-tab="musik" style="flex:1;">
              ${NS.icons.withLabel('speaker', `Musik & Suara Tenang (${musics.length})`, 20)}
            </button>
          </div>

          ${activeTab === 'video' && viewMode === 'browse' ? `
            <div class="card stack-md">
              <div class="yt-search-bar">
                <div class="yt-search-input-wrap">
                  ${NS.icons.svg('search', 20)}
                  <input
                    type="search"
                    class="form-input"
                    id="yt-search-input"
                    placeholder="Cari video edukasi (contoh: hipertensi, obat, makan sehat)..."
                    value="${NS.utils.escapeHtml(searchQuery)}"
                  />
                </div>
                ${searchQuery || activeCategory !== 'SEMUA' ? `
                  <button type="button" class="btn btn-secondary" id="yt-reset-filter">Tampilkan Semua</button>
                ` : ''}
              </div>

              <div class="yt-chips" role="tablist" aria-label="Filter kategori edukasi">
                <button type="button" class="yt-chip ${activeCategory === 'SEMUA' ? 'active' : ''}" data-yt-cat="SEMUA">
                  Semua Kategori (${videos.length})
                </button>
                ${categories.map((cat) => {
                  const cnt = videos.filter((v) => v.kategori === cat).length;
                  if (cnt === 0 && !(NS.seed?.EDU_CATEGORIES || []).includes(cat)) return '';
                  return `
                    <button type="button" class="yt-chip ${activeCategory === cat ? 'active' : ''}" data-yt-cat="${NS.utils.escapeHtml(cat)}">
                      ${NS.utils.escapeHtml(cat)} (${cnt})
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            ${filteredVideos.length === 0 ? `
              <div class="card stack-md">
                <p style="margin:0;color:var(--color-text-secondary);">
                  Tidak ada video edukasi yang cocok dengan pencarian atau kategori yang dipilih.
                </p>
                <div>
                  <button type="button" class="btn btn-primary" id="yt-empty-reset">Lihat Semua Video Edukasi</button>
                </div>
              </div>
            ` : `
              <div class="yt-grid">
                ${filteredVideos.map((v) => {
                  const vidSteps = getVideoSteps(v);
                  const vidTl = (v.sumber === 'builtin' || v.sumber === 'petugas_animasi') ? buildTimeline(vidSteps) : null;
                  const displayDur = vidTl ? formatMinSec(vidTl.totalDuration) : (v.durasi || 'Video');
                  const cardCopy = { ...v, durasi: displayDur };
                  return `
                    <article class="yt-card">
                      <div data-watch-vid="${v.id}" role="button" tabindex="0" aria-label="Putar video ${NS.utils.escapeHtml(v.judul)}">
                        ${renderVideoThumbHtml(cardCopy)}
                      </div>
                      <div class="yt-card-body">
                        <div class="row-wrap" style="gap:6px;">
                          <span class="badge badge-info">${NS.utils.escapeHtml(v.kategori)}</span>
                          ${v.sumberStandar ? `<span class="badge badge-hijau">${NS.utils.escapeHtml(v.sumberStandar)}</span>` : ''}
                          ${(v.sumber !== 'builtin' && !v.isBuiltin) ? `<span class="badge badge-hijau">Dari Petugas</span>` : ''}
                        </div>
                        <h2 class="yt-card-title">${NS.utils.escapeHtml(v.judul)}</h2>
                        <p class="yt-card-desc">${NS.utils.escapeHtml(v.hasilEdukasi || v.deskripsi || '')}</p>
                        <button type="button" class="btn btn-primary" data-watch-vid="${v.id}" style="width:100%;margin-top:4px;">
                          ${NS.icons.withLabel('play', 'Putar Video', 18)}
                        </button>
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            `}

            <div class="card stack-sm" style="border-left:5px solid var(--color-primary);">
              <h3 class="card-title">Video Edukasi Sederhana Sesuai Standar Kemenkes RI</h3>
              <p style="margin:0;font-size:var(--text-sm);color:var(--color-text-secondary);">
                Materi edukasi yang tersedia disusun mengacu pada pedoman Kemenkes RI yang relevan, seperti PATUH &amp; CERDIK Hipertensi, Isi Piringku, Gema Cermat Obat, SKILAS, dan Keamanan Rumah Lansia.
                Jika terhubung ke internet, Bapak/Ibu atau keluarga juga dapat menelusuri video resmi Kemenkes RI langsung di YouTube:
              </p>
              <div class="row-wrap">
                <a href="https://www.youtube.com/results?search_query=Senam+Sehat+Bugar+Kementerian+Kesehatan+RI" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Cari Senam Sehat Bugar Kemenkes RI di YouTube</a>
                <a href="https://www.youtube.com/results?search_query=Isi+Piringku+Lansia+Kemenkes+RI" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Cari Isi Piringku Lansia Kemenkes RI di YouTube</a>
                <a href="https://www.youtube.com/results?search_query=Pengendalian+Hipertensi+Lansia+Kemenkes+RI" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Cari Edukasi Hipertensi Kemenkes RI di YouTube</a>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'video' && viewMode === 'watch' && selectedVideo ? `
            <div>
              <button type="button" class="btn btn-secondary" id="yt-back-browse">
                ${NS.icons.withLabel('back', 'Kembali ke Daftar Video Edukasi', 20)}
              </button>
            </div>

            <div class="yt-watch-layout">
              <div class="card stack-md">
                ${localMediaUrl ? `
                  <video class="video-frame" controls src="${localMediaUrl}"></video>
                ` : selectedVideo.sumber === 'upload' && uploadedBlobUrl ? `
                  <video class="video-frame" controls src="${uploadedBlobUrl}"></video>
                ` : selectedVideo.sumber === 'url' ? (() => {
                  const yt = toYouTubeEmbed(selectedVideo.urlOrPreset);
                  return yt
                    ? `<div class="stack-sm">
                         <div class="yt-embed-wrap" id="yt-embed-wrap">
                           <div class="yt-embed-loader" id="yt-embed-loader">Memuat video YouTube...</div>
                           <iframe
                             id="yt-player-iframe"
                             class="video-frame"
                             src="${NS.utils.escapeHtml(yt)}"
                             loading="eager"
                             allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                             referrerpolicy="strict-origin-when-cross-origin"
                             allowfullscreen
                             title="${NS.utils.escapeHtml(selectedVideo.judul)}"
                           ></iframe>
                         </div>
                         <div class="alert-box info row-between">
                           <span>Video diputar langsung di dalam SILANSIA. Jika koneksi terputus atau dibatasi jaringan, Anda juga dapat membuka tautan cadangan:</span>
                           <a href="${NS.utils.escapeHtml(selectedVideo.urlOrPreset)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Buka di YouTube</a>
                         </div>
                       </div>`
                    : `<video class="video-frame" controls playsinline preload="metadata" src="${NS.utils.escapeHtml(selectedVideo.urlOrPreset)}"></video>`;
                })() : `
                  <div class="edu-video-stage" id="edu-video-stage">
                    <canvas id="edu-video-canvas" width="1280" height="720" style="width:100%;height:auto;border-radius:var(--radius-md);background:#f0fdfa;display:block;"></canvas>

                    <div class="edu-timeline-bar">
                      <div class="row-between" style="margin-bottom:6px;">
                        <span style="font-size:var(--text-sm);font-weight:700;color:#ccfbf1;">⏱️ Geser Waktu Video (Menit : Detik)</span>
                        <span id="edu-time-label" class="edu-time-badge">${formatMinSec(currentTimeSec)} / ${formatMinSec(timeline.totalDuration)}</span>
                      </div>
                      <input
                        type="range"
                        id="edu-seek-slider"
                        class="edu-seek-slider"
                        min="0"
                        max="${timeline.totalDuration.toFixed(2)}"
                        step="0.1"
                        value="${currentTimeSec.toFixed(2)}"
                        aria-label="Geser menit dan detik video"
                      />
                    </div>

                    <div class="row-wrap">
                      <button type="button" class="btn btn-secondary" id="btn-vid-rewind" title="Putar mundur ${skipSeconds} detik">
                        ⏪ -${skipSeconds} Detik
                      </button>
                      <button type="button" class="btn btn-lg" style="background:#facc15;color:#0f172a;flex:2;min-width:220px;font-weight:800;" id="btn-vid-toggle">
                        ${videoPlaying ? '⏸ Jeda Video' : (currentTimeSec > 0.5 && currentTimeSec < timeline.totalDuration - 0.5 ? '▶ Lanjutkan Video' : '▶ Putar Video + Suara')}
                      </button>
                      <button type="button" class="btn btn-secondary" id="btn-vid-forward" title="Maju cepat ${skipSeconds} detik">
                        ⏩ +${skipSeconds} Detik
                      </button>
                    </div>

                    <div class="edu-settings-panel stack-sm">
                      <div class="row-between" style="flex-wrap:wrap;gap:10px;">
                        <div class="row-wrap" style="align-items:center;">
                          <span style="font-size:var(--text-xs);color:#ccfbf1;font-weight:700;">🔊 Kekuatan Suara Video:</span>
                          ${[
                            { g: 1.0, lbl: 'Normal' },
                            { g: 1.65, lbl: 'Besar (Lansia)' },
                            { g: 2.3, lbl: 'Sangat Besar' }
                          ].map((opt) => `
                            <button type="button" class="btn btn-sm ${Math.abs(voiceGain - opt.g) < 0.15 ? 'btn-accent' : 'btn-secondary'}" data-vid-gain="${opt.g}">
                              ${opt.lbl}
                            </button>
                          `).join('')}
                        </div>
                        <div class="row-wrap" style="align-items:center;min-width:160px;">
                          <input type="range" id="rng-vid-gain" min="0.5" max="2.5" step="0.05" value="${voiceGain}" style="width:130px;accent-color:#facc15;" aria-label="Atur kekerasan suara video" />
                          <span id="lbl-vid-gain" style="font-size:var(--text-xs);font-weight:700;color:#fef08a;">${Math.round(voiceGain * 100)}%</span>
                        </div>
                      </div>
                    </div>

                    <div class="row-wrap">
                      <button type="button" class="btn btn-soft btn-sm" id="btn-vid-prev">⏮ Langkah Sebelumnya</button>
                      <button type="button" class="btn btn-soft btn-sm" id="btn-vid-repeat">🔁 Ulangi Langkah Ini</button>
                      <button type="button" class="btn btn-soft btn-sm" id="btn-vid-next">⏭ Langkah Berikutnya</button>
                      <button type="button" class="btn btn-secondary btn-sm" id="btn-vid-restart">↺ Dari Awal (00:00)</button>
                    </div>

                    <div class="edu-settings-panel stack-sm">
                      <div class="row-between" style="flex-wrap:wrap;gap:10px;">
                        <div class="row-wrap" style="align-items:center;">
                          <span style="font-size:var(--text-xs);color:#ccfbf1;font-weight:700;">Kecepatan Video:</span>
                          ${[
                            { r: 0.75, lbl: '0.75x Pelan' },
                            { r: 1.0, lbl: '1.0x Normal' },
                            { r: 1.25, lbl: '1.25x Cepat' },
                            { r: 1.5, lbl: '1.5x' }
                          ].map((opt) => `
                            <button type="button" class="btn btn-sm ${Math.abs(playbackRate - opt.r) < 0.01 ? 'btn-accent' : 'btn-secondary'}" data-speed="${opt.r}">
                              ${opt.lbl}
                            </button>
                          `).join('')}
                        </div>
                        <div class="row-wrap">
                          <button type="button" class="btn btn-sm btn-soft" id="btn-vid-voice">
                            ${audioNarrate ? '🔊 Suara Aktif' : '🔇 Suara Bisu'}
                          </button>
                          <button type="button" class="btn btn-sm btn-secondary" id="btn-vid-fullscreen">⛶ Layar Penuh</button>
                        </div>
                      </div>
                    </div>

                    <div style="background:rgba(255,255,255,0.12);border-radius:var(--radius-sm);padding:12px 16px;">
                      <strong>Daftar Langkah &amp; Waktu (Ketuk untuk melompat):</strong>
                      <ol style="margin:8px 0 0;padding-left:22px;display:grid;gap:8px;font-size:var(--text-sm);">
                        ${timeline.segments.map((seg, idx) => `
                          <li data-jump-step="${idx}" style="cursor:pointer;${idx === stepIdx ? 'font-weight:800;color:#fef08a;' : 'opacity:0.92;'}">
                            <span class="badge" style="background:rgba(255,255,255,0.18);color:#fff;margin-right:6px;">${formatMinSec(seg.startSec)}</span>
                            <strong>${NS.utils.escapeHtml(seg.step.judulLangkah)}</strong> — ${NS.utils.escapeHtml(seg.step.layarTeks)}
                          </li>
                        `).join('')}
                      </ol>
                    </div>
                  </div>
                `}

                <div class="stack-sm" style="border-top:1px solid var(--color-border);padding-top:14px;">
                  <div class="row-between">
                    <div class="row-wrap">
                      <span class="badge badge-info">${NS.utils.escapeHtml(selectedVideo.kategori)}</span>
                      ${selectedVideo.sumberStandar ? `<span class="badge badge-hijau">${NS.utils.escapeHtml(selectedVideo.sumberStandar)}</span>` : ''}
                      <span class="badge badge-hijau">Durasi: ${selectedVideo.sumber === 'builtin' || selectedVideo.sumber === 'petugas_animasi' ? formatMinSec(timeline.totalDuration) : NS.utils.escapeHtml(selectedVideo.durasi || '-')}</span>
                      ${hasCustomOfficerVoice ? `<span class="badge badge-hijau">Suara Asli Petugas</span>` : ''}
                    </div>
                    <button type="button" class="btn btn-soft btn-sm" id="yt-read-desc">
                      ${NS.icons.withLabel('speaker', 'Bacakan Ringkasan', 18)}
                    </button>
                  </div>
                  <h2 style="margin:4px 0 0;font-size:var(--text-xl);">${NS.utils.escapeHtml(selectedVideo.judul)}</h2>
                  <p style="margin:0;color:var(--color-text-secondary);">${NS.utils.escapeHtml(selectedVideo.deskripsi || '')}</p>

                  ${(selectedVideo.hasilEdukasi || (selectedVideo.sumber !== 'builtin' && !selectedVideo.isBuiltin)) ? `
                    <div class="alert-box hijau">
                      <strong>Pesan &amp; Hasil Edukasi Petugas:</strong>
                      <div style="margin-top:4px;">${NS.utils.escapeHtml(selectedVideo.hasilEdukasi || selectedVideo.deskripsi || '-')}</div>
                      ${selectedVideo.tanggalEdukasi ? `<div style="font-size:var(--text-xs);margin-top:6px;">Tanggal: ${NS.utils.formatDateID(selectedVideo.tanggalEdukasi)}</div>` : ''}
                    </div>
                  ` : ''}

                  <div class="row-between" style="padding-top:6px;">
                    <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                      Putar File Video MP4 dari Perangkat
                      <input type="file" id="inp-local-video" accept="video/*" style="display:none;" />
                    </label>
                    ${localMediaUrl ? `<button type="button" class="btn btn-soft btn-sm" id="btn-clear-local-vid">Kembali ke Video Edukasi</button>` : ''}
                  </div>
                </div>
              </div>

              <aside class="card stack-sm" aria-label="Materi Terkait">
                <h3 class="card-title">Materi Terkait (${relatedVideos.length})</h3>
                <div class="stack-sm">
                  ${relatedVideos.map((v) => {
                    const vSteps = getVideoSteps(v);
                    const vTl = (v.sumber === 'builtin' || v.sumber === 'petugas_animasi') ? buildTimeline(vSteps) : null;
                    const dur = vTl ? formatMinSec(vTl.totalDuration) : (v.durasi || 'Video');
                    const fallbackUri = buildThumbSvgDataUri({ ...v, durasi: dur });
                    const ytId = v.sumber === 'url' ? getYouTubeId(v.urlOrPreset) : null;
                    const thumbSrc = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : fallbackUri;
                    return `
                      <button type="button" class="yt-related-item" data-pick-vid="${v.id}">
                        <div class="yt-related-thumb">
                          <img src="${thumbSrc}" alt="${NS.utils.escapeHtml(v.judul)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${fallbackUri}';" />
                          <span class="yt-duration-badge" style="font-size:0.7rem;padding:2px 6px;right:4px;bottom:4px;">${NS.utils.escapeHtml(dur)}</span>
                        </div>
                        <div>
                          <div style="font-weight:700;font-size:var(--text-sm);line-height:1.3;color:var(--color-text);">${NS.utils.escapeHtml(v.judul)}</div>
                          <div style="font-size:var(--text-xs);color:var(--color-text-muted);margin-top:4px;">${NS.utils.escapeHtml(v.kategori)}</div>
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </aside>
            </div>
          ` : ''}

          ${activeTab === 'musik' ? `
            <div class="grid-2" style="align-items:start;">
              <div class="audio-player-box stack-md">
                <div class="row-between">
                  <span class="badge" style="background:rgba(255,255,255,0.18);color:#fff;">
                    ${audioState.isPlaying ? '🔊 Sedang Diputar' : '⏸ Siap Diputar'}
                  </span>
                  <span style="font-size:var(--text-sm);opacity:0.85;">Musik Penenang</span>
                </div>

                <div>
                  <h2 style="margin:0 0 6px;font-size:var(--text-xl);color:#fff;">
                    ${NS.utils.escapeHtml((musics.find((m) => m.id === activeMusicId) || musics[0])?.judul || 'Pilih Musik Penenang')}
                  </h2>
                  <p style="margin:0;opacity:0.85;font-size:var(--text-sm);">
                    ${NS.utils.escapeHtml((musics.find((m) => m.id === activeMusicId) || musics[0])?.deskripsi || '')}
                  </p>
                </div>

                <div class="row-wrap">
                  <button type="button" class="btn btn-lg" style="background:#14b8a6;color:#042f2e;flex:1;" id="btn-audio-play">
                    ▶ Putar Musik
                  </button>
                  <button type="button" class="btn btn-lg" style="background:rgba(255,255,255,0.16);color:#fff;flex:1;" id="btn-audio-stop">
                    ⏹ Hentikan
                  </button>
                </div>

                <div class="form-group">
                  <label style="font-size:var(--text-sm);color:#ccfbf1;">Atur Volume Suara</label>
                  <input type="range" id="rng-volume" min="0" max="1" step="0.05" value="${audioState.currentVolume}" style="width:100%;" />
                </div>

                <div class="row-between">
                  <span style="font-size:var(--text-sm);color:#ccfbf1;">Berhenti Otomatis Dalam:</span>
                  <div class="row-wrap">
                    <button type="button" class="btn btn-sm btn-secondary" data-sleep="5">5 Mnt</button>
                    <button type="button" class="btn btn-sm btn-secondary" data-sleep="15">15 Mnt</button>
                    <button type="button" class="btn btn-sm btn-secondary" data-sleep="30">30 Mnt</button>
                  </div>
                </div>

                <div style="border-top:1px solid rgba(255,255,255,0.18);padding-top:12px;">
                  <label class="btn btn-secondary" style="width:100%;cursor:pointer;">
                    🎶 Atau Putar File Musik MP3 dari Perangkat Anda
                    <input type="file" id="inp-local-audio" accept="audio/*" style="display:none;" />
                  </label>
                  <audio id="local-audio-el" controls class="hidden" style="width:100%;margin-top:10px;"></audio>
                </div>
              </div>

              <div class="card stack-sm">
                <h3 class="card-title">Pilih Musik &amp; Suara Alam</h3>
                ${musics.map((m) => {
                  const isActive = (activeMusicId || musics[0]?.id) === m.id;
                  return `
                    <button type="button" class="checklist-item ${isActive ? 'checked' : ''}" data-pick-music="${m.id}" style="width:100%;text-align:left;">
                      <div>
                        <div style="font-weight:700;">🎵 ${NS.utils.escapeHtml(m.judul)}</div>
                        <div style="font-size:var(--text-xs);color:var(--color-text-muted);">${NS.utils.escapeHtml(m.kategori)}</div>
                      </div>
                      <span class="badge badge-info">Putar</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;

      container.querySelectorAll('[data-ed-tab]').forEach((b) => {
        b.onclick = () => {
          stopVideoPlayer();
          activeTab = b.getAttribute('data-ed-tab');
          draw();
        };
      });

      if (activeTab === 'video') {
        if (viewMode === 'browse') {
          const searchInp = container.querySelector('#yt-search-input');
          if (searchInp) {
            searchInp.oninput = (e) => {
              searchQuery = e.target.value;
              draw();
              const nextInp = container.querySelector('#yt-search-input');
              if (nextInp) {
                nextInp.focus();
                nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
              }
            };
          }
          const resetBtn = container.querySelector('#yt-reset-filter');
          if (resetBtn) {
            resetBtn.onclick = () => { searchQuery = ''; activeCategory = 'SEMUA'; draw(); };
          }
          const emptyReset = container.querySelector('#yt-empty-reset');
          if (emptyReset) {
            emptyReset.onclick = () => { searchQuery = ''; activeCategory = 'SEMUA'; draw(); };
          }
          container.querySelectorAll('[data-yt-cat]').forEach((b) => {
            b.onclick = () => {
              activeCategory = b.getAttribute('data-yt-cat');
              draw();
            };
          });
          container.querySelectorAll('[data-watch-vid]').forEach((el) => {
            el.onclick = () => {
              stopVideoPlayer({ resetTime: true });
              selectedVideoId = el.getAttribute('data-watch-vid');
              viewMode = 'watch';
              localMediaUrl = null;
              preloadVideoAssets(getActiveVideo());
              draw();
            };
          });
        } else {
          if (selectedVideo) {
            preloadVideoAssets(selectedVideo);
          }
          const ytIframe = container.querySelector('#yt-player-iframe');
          const ytLoader = container.querySelector('#yt-embed-loader');
          if (ytIframe && ytLoader) {
            ytIframe.addEventListener('load', () => {
              ytLoader.classList.add('hidden');
            }, { once: true });
          }
          const backBtn = container.querySelector('#yt-back-browse');
          if (backBtn) {
            backBtn.onclick = () => {
              stopVideoPlayer({ resetTime: true });
              viewMode = 'browse';
              localMediaUrl = null;
              draw();
            };
          }
          const readDescBtn = container.querySelector('#yt-read-desc');
          if (readDescBtn && selectedVideo) {
            readDescBtn.onclick = () => {
              NS.audio.speak(`${selectedVideo.judul}. ${selectedVideo.hasilEdukasi || selectedVideo.deskripsi || ''}`);
            };
          }
          if (selectedVideo && selectedVideo.sumber !== 'url' && selectedVideo.sumber !== 'upload' && !localMediaUrl) {
            startCanvasLoop(selectedVideo);
          }

          container.querySelectorAll('[data-pick-vid]').forEach((b) => {
            b.onclick = () => {
              stopVideoPlayer({ resetTime: true });
              selectedVideoId = b.getAttribute('data-pick-vid');
              viewMode = 'watch';
              localMediaUrl = null;
              preloadVideoAssets(getActiveVideo());
              draw();
            };
          });

        const seekEl = container.querySelector('#edu-seek-slider');
        if (seekEl && selectedVideo) {
          seekEl.oninput = (e) => {
            seekTo(Number(e.target.value));
          };
        }

        const rewindBtn = container.querySelector('#btn-vid-rewind');
        if (rewindBtn && selectedVideo) {
          rewindBtn.onclick = () => {
            seekTo(currentTimeSec - skipSeconds);
          };
        }

        const forwardBtn = container.querySelector('#btn-vid-forward');
        if (forwardBtn && selectedVideo) {
          forwardBtn.onclick = () => {
            seekTo(currentTimeSec + skipSeconds);
          };
        }

        container.querySelectorAll('[data-jump-step]').forEach((li) => {
          li.onclick = () => {
            const targetIdx = Number(li.getAttribute('data-jump-step'));
            const tl = buildTimeline(getVideoSteps(selectedVideo));
            const seg = tl.segments[targetIdx];
            if (seg) {
              seekTo(seg.startSec, { autoResume: true });
              syncControlsDom(selectedVideo);
            }
          };
        });

        const toggleBtn = container.querySelector('#btn-vid-toggle');
        if (toggleBtn && selectedVideo) {
          toggleBtn.onclick = () => {
            if (videoPlaying) {
              pauseVideoPlayer();
              syncControlsDom(selectedVideo);
              return;
            }
            const tl = buildTimeline(getVideoSteps(selectedVideo));
            if (currentTimeSec >= tl.totalDuration - 0.3) {
              currentTimeSec = 0;
            }
            videoPlaying = true;
            syncControlsDom(selectedVideo);
            syncAudioForCurrentTime(selectedVideo, true);
            startCanvasLoop(selectedVideo);
          };
        }

        const prevBtn = container.querySelector('#btn-vid-prev');
        if (prevBtn && selectedVideo) {
          prevBtn.onclick = () => {
            const tl = buildTimeline(getVideoSteps(selectedVideo));
            const totalSteps = Math.max(1, tl.segments.length);
            const targetIdx = (stepIdx - 1 + totalSteps) % totalSteps;
            const seg = tl.segments[targetIdx];
            if (seg) {
              seekTo(seg.startSec, { autoResume: videoPlaying });
              syncControlsDom(selectedVideo);
            }
          };
        }

        const repeatBtn = container.querySelector('#btn-vid-repeat');
        if (repeatBtn && selectedVideo) {
          repeatBtn.onclick = () => {
            const tl = buildTimeline(getVideoSteps(selectedVideo));
            const seg = tl.segments[stepIdx];
            if (seg) {
              seekTo(seg.startSec, { autoResume: true });
              syncControlsDom(selectedVideo);
            }
          };
        }

        const nextBtn = container.querySelector('#btn-vid-next');
        if (nextBtn && selectedVideo) {
          nextBtn.onclick = () => {
            const tl = buildTimeline(getVideoSteps(selectedVideo));
            const totalSteps = Math.max(1, tl.segments.length);
            const targetIdx = (stepIdx + 1) % totalSteps;
            const seg = tl.segments[targetIdx];
            if (seg) {
              seekTo(seg.startSec, { autoResume: videoPlaying });
              syncControlsDom(selectedVideo);
            }
          };
        }

        const restartBtn = container.querySelector('#btn-vid-restart');
        if (restartBtn && selectedVideo) {
          restartBtn.onclick = () => {
            seekTo(0, { autoResume: true });
            syncControlsDom(selectedVideo);
          };
        }

        const voiceBtn = container.querySelector('#btn-vid-voice');
        if (voiceBtn) {
          voiceBtn.onclick = () => {
            audioNarrate = !audioNarrate;
            NS.audio.setVoiceMuted(!audioNarrate);
            if (!audioNarrate && typeof window !== 'undefined' && 'speechSynthesis' in window) {
              try { window.speechSynthesis.cancel(); } catch (_e) {}
            }
            syncControlsDom(selectedVideo);
          };
        }

        const gainSlider = container.querySelector('#rng-vid-gain');
        const gainLabel = container.querySelector('#lbl-vid-gain');
        if (gainSlider) {
          gainSlider.oninput = (e) => {
            voiceGain = NS.audio.setVoiceGain(Number(e.target.value));
            if (gainLabel) gainLabel.textContent = `${Math.round(voiceGain * 100)}%`;
          };
          gainSlider.onchange = () => syncControlsDom(selectedVideo);
        }
        container.querySelectorAll('[data-vid-gain]').forEach((gb) => {
          gb.onclick = () => {
            voiceGain = NS.audio.setVoiceGain(Number(gb.getAttribute('data-vid-gain')));
            NS.ui.toast(`Kekuatan suara video diatur ke ${Math.round(voiceGain * 100)}%`, 'info');
            syncControlsDom(selectedVideo);
          };
        });

        const fsBtn = container.querySelector('#btn-vid-fullscreen');
        const canvasEl = container.querySelector('#edu-video-canvas');
        if (fsBtn && canvasEl) {
          fsBtn.onclick = () => {
            if (document.fullscreenElement) {
              document.exitFullscreen().catch(() => {});
            } else if (canvasEl.requestFullscreen) {
              canvasEl.requestFullscreen().catch(() => {});
            }
          };
        }

        container.querySelectorAll('[data-speed]').forEach((sb) => {
          sb.onclick = () => {
            playbackRate = Number(sb.getAttribute('data-speed'));
            NS.audio.setVoicePlaybackRate(playbackRate);
            NS.ui.toast(`Kecepatan video diatur ke ${playbackRate}x`, 'info');
            syncControlsDom(selectedVideo);
          };
        });

        container.querySelectorAll('[data-skip]').forEach((kb) => {
          kb.onclick = () => {
            skipSeconds = Number(kb.getAttribute('data-skip'));
            NS.ui.toast(`Lompatan mundur/maju diatur ke ${skipSeconds} detik`, 'info');
            draw();
          };
        });

        const inpVid = container.querySelector('#inp-local-video');
        if (inpVid) {
          inpVid.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            stopVideoPlayer({ resetTime: true });
            localMediaUrl = URL.createObjectURL(file);
            draw();
          };
        }
        const clrBtn = container.querySelector('#btn-clear-local-vid');
        if (clrBtn) {
          clrBtn.onclick = () => {
            localMediaUrl = null;
            draw();
          };
        }
        }
      }

      if (activeTab === 'musik') {
        const playTrack = (m) => {
          if (!m) return;
          activeMusicId = m.id;
          if (m.sumber === 'builtin') {
            NS.audio.playPreset(m.urlOrPreset);
            NS.ui.toast(`Memutar: ${m.judul}`, 'success');
          } else {
            NS.audio.stop();
            const audioEl = container.querySelector('#local-audio-el');
            audioEl.src = m.urlOrPreset;
            audioEl.classList.remove('hidden');
            audioEl.play().catch(() => {});
          }
          draw();
        };

        container.querySelectorAll('[data-pick-music]').forEach((b) => {
          b.onclick = () => {
            const m = musics.find((x) => x.id === b.getAttribute('data-pick-music'));
            playTrack(m);
          };
        });

        container.querySelector('#btn-audio-play').onclick = () => {
          const m = musics.find((x) => x.id === activeMusicId) || musics[0];
          playTrack(m);
        };
        container.querySelector('#btn-audio-stop').onclick = () => {
          NS.audio.stop();
          const audioEl = container.querySelector('#local-audio-el');
          if (audioEl) audioEl.pause();
          NS.ui.toast('Musik dihentikan.', 'info');
          draw();
        };
        container.querySelector('#rng-volume').oninput = (e) => {
          NS.audio.setVolume(e.target.value);
        };
        container.querySelectorAll('[data-sleep]').forEach((b) => {
          b.onclick = () => {
            const mins = Number(b.getAttribute('data-sleep'));
            if (sleepTimerHandle) clearTimeout(sleepTimerHandle);
            sleepTimerHandle = setTimeout(() => {
              NS.audio.stop();
              NS.ui.toast('Timer tidur selesai, musik dimatikan.', 'info');
            }, mins * 60 * 1000);
            NS.ui.toast(`Timer diset: musik akan berhenti dalam ${mins} menit.`, 'success');
          };
        });
        container.querySelector('#inp-local-audio').onchange = (e) => {
          const file = e.target.files[0];
          if (!file) return;
          NS.audio.stop();
          const audioEl = container.querySelector('#local-audio-el');
          audioEl.src = URL.createObjectURL(file);
          audioEl.classList.remove('hidden');
          audioEl.play().catch(() => {});
          NS.ui.toast(`Memutar audio: ${file.name}`, 'success');
        };
      }
    };

    draw();
  }

  NS.views = NS.views || {};
  NS.views.lansiaEdukasi = { render, getYouTubeId, toYouTubeEmbed };
})();
