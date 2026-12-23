(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  function toast(message, type = 'info') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.classList.add('hidden');
  }

  function openModal({ title, bodyHtml, footerHtml = '', onMount }) {
    const root = document.getElementById('modal-root');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const footerEl = document.getElementById('modal-footer');
    const closeBtn = document.getElementById('modal-close-btn');

    titleEl.textContent = title || '';
    bodyEl.innerHTML = bodyHtml || '';
    if (footerHtml) {
      footerEl.innerHTML = footerHtml;
      footerEl.classList.remove('hidden');
    } else {
      footerEl.innerHTML = '';
      footerEl.classList.add('hidden');
    }

    root.classList.remove('hidden');
    closeBtn.onclick = closeModal;
    root.onclick = (e) => {
      if (e.target === root) closeModal();
    };

    if (typeof onMount === 'function') {
      onMount(bodyEl, footerEl);
    }
  }

  function statusBadge(status, customText) {
    const map = {
      hijau: 'Normal / Baik',
      kuning: 'Waspada',
      merah: 'Risiko Tinggi'
    };
    const cls = ['hijau', 'kuning', 'merah'].includes(status) ? `badge-${status}` : 'badge-neutral';
    const text = customText || map[status] || status;
    return `<span class="badge ${cls}">${NS.utils.escapeHtml(text)}</span>`;
  }

  function confirmDialog(title, message, onConfirm) {
    openModal({
      title,
      bodyHtml: `<p>${NS.utils.escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="dlg-cancel">Batal</button>
        <button type="button" class="btn btn-danger" id="dlg-ok">Ya, Lanjutkan</button>
      `,
      onMount: (_b, footer) => {
        footer.querySelector('#dlg-cancel').onclick = closeModal;
        footer.querySelector('#dlg-ok').onclick = async () => {
          closeModal();
          await onConfirm();
        };
      }
    });
  }

  NS.ui = {
    toast,
    openModal,
    closeModal,
    statusBadge,
    confirmDialog
  };
})();
