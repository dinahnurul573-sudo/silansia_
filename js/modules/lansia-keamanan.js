(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  async function render(container, ctx) {
    const lid = ctx.session.userId;

    const draw = async () => {
      const records = await NS.db.getByIndex('home_safety', 'lansiaId', lid);
      const latest = [...records].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))[0];
      const checklist = latest?.checklist ? { ...latest.checklist } : {};
      const evalRes = NS.clinical.evaluateHomeSafety(checklist);

      const areas = Array.from(new Set(NS.clinical.HOME_SAFETY_ITEMS.map((i) => i.area)));

      container.innerHTML = `
        <div class="stack-lg">
          <div class="row-between">
            <div>
              <h1 style="margin:0;font-size:var(--text-2xl);">Checklist Keamanan Rumah Lansia</h1>
              <p style="margin:4px 0 0;color:var(--color-text-secondary);">
                Panduan pencegahan jatuh dan cedera di rumah sesuai standar <strong>Kemenkes RI</strong>.
              </p>
            </div>
            <button type="button" class="btn btn-soft" id="btn-speak-safety">🔊 Bacakan Hasil Keamanan</button>
          </div>

          <div class="card stack-md">
            <div class="row-between">
              <div>
                <div class="kpi-label">Tingkat Keamanan Rumah Saat Ini</div>
                <div class="kpi-value" style="font-size:var(--text-xl);">${evalRes.amanCount} dari ${evalRes.total} Kriteria Aman (${evalRes.skor}%)</div>
              </div>
              ${NS.ui.statusBadge(evalRes.status, evalRes.label)}
            </div>

            <div class="progress-track">
              <div class="progress-fill" style="width:${evalRes.skor}%;"></div>
            </div>

            ${evalRes.perluPerbaikan.length > 0 ? `
              <div class="alert-box ${evalRes.status === 'merah' ? 'merah' : 'kuning'}">
                <strong>Saran Perbaikan Prioritas di Rumah:</strong>
                <ul style="margin:6px 0 0;padding-left:20px;display:grid;gap:4px;">
                  ${evalRes.perluPerbaikan.slice(0, 4).map((it) => `<li><strong>${NS.utils.escapeHtml(it.area)}:</strong> ${NS.utils.escapeHtml(it.tip)}</li>`).join('')}
                </ul>
              </div>
            ` : `
              <div class="alert-box hijau">
                <strong>Sangat Baik!</strong> Seluruh poin keamanan rumah telah terpenuhi. Pertahankan kerapian dan pencahayaan rumah setiap hari.
              </div>
            `}
          </div>

          ${areas.map((area) => {
            const items = NS.clinical.HOME_SAFETY_ITEMS.filter((i) => i.area === area);
            return `
              <div class="card stack-sm">
                <h2 class="card-title">🏡 Area: ${NS.utils.escapeHtml(area)}</h2>
                <div class="stack-sm">
                  ${items.map((item) => {
                    const checked = Boolean(checklist[item.key]);
                    return `
                      <label class="checklist-item ${checked ? 'checked' : ''}">
                        <div>
                          <div style="font-weight:700;">${NS.utils.escapeHtml(item.title)}</div>
                          <div style="font-size:var(--text-xs);color:var(--color-text-secondary);">${NS.utils.escapeHtml(item.tip)}</div>
                        </div>
                        <input type="checkbox" data-hs-key="${item.key}" ${checked ? 'checked' : ''} style="width:28px;height:28px;accent-color:var(--color-primary);cursor:pointer;" />
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      container.querySelectorAll('[data-hs-key]').forEach((chk) => {
        chk.onchange = async () => {
          const key = chk.getAttribute('data-hs-key');
          const nextChecklist = { ...checklist, [key]: chk.checked };
          const recId = `hs_${lid}_${NS.utils.todayISO()}`;
          await NS.db.put('home_safety', {
            id: recId,
            lansiaId: lid,
            tanggal: NS.utils.todayISO(),
            checklist: nextChecklist
          });
          NS.ui.toast('Checklist keamanan rumah disimpan.', 'success');
          draw();
        };
      });

      container.querySelector('#btn-speak-safety').onclick = () => {
        const tips = evalRes.perluPerbaikan.slice(0, 2).map((p) => p.tip).join(' ');
        NS.audio.speak(`Skor keamanan rumah Anda ${evalRes.skor} persen, status ${evalRes.label}. ${tips}`);
      };
    };

    await draw();
  }

  NS.views = NS.views || {};
  NS.views.lansiaKeamanan = { render };
})();