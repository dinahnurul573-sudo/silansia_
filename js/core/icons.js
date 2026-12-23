(function () {
  'use strict';

  const NS = (window.SILANSIA = window.SILANSIA || {});

  const SVG_PATHS = {
    home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M17.5 14.5c2.4.4 4 2.1 4 4.5"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/>',
    video: '<rect x="2.5" y="5" width="14" height="14" rx="2.5"/><path d="M16.5 10l5-3v10l-5-3z"/>',
    play: '<polygon points="6,4 20,12 6,20" fill="currentColor" stroke="none"/>',
    heart: '<path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8 3.8 4.5 7.4 4.5c2 0 3.6 1 4.6 2.5 1-1.5 2.6-2.5 4.6-2.5 3.6 0 5.8 3.5 4.6 6.8-1.7 4.5-9.2 9.2-9.2 9.2z"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4"/><path d="M9 10h6"/><path d="M9 14h6"/><path d="M9 18h4"/>',
    chat: '<path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-5 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M7 10h10"/><path d="M7 14h6"/>',
    stethoscope: '<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v3a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="12" r="2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M3 10h18"/><path d="M8 15h3"/>',
    excel: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M9 13l4 5"/><path d="M13 13l-4 5"/>',
    pdf: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 15h8"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2C9.8 21 3 14.2 3 6a2 2 0 0 1 2-2z"/>',
    whatsapp: '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3z"/><path d="M9.5 8.8c.2-.4.4-.4.7-.4h.6c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .5-.1.6l-.5.6c-.1.1-.2.3-.1.5.4.8 1.2 1.6 2 2 .2.1.4 0 .5-.1l.6-.5c.2-.2.4-.2.6-.1l1.7.7c.3.1.4.3.4.5v.6c0 .3-.2.7-.7.9-.7.3-1.8.3-3.1-.3-1.7-.8-3.3-2.4-4.1-4.1-.6-1.3-.6-2.4-.3-3.1z"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
    alert: '<path d="M12 3L2.5 19.5h19L12 3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="0.8" fill="currentColor"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    shield: '<path d="M12 3l8 3.5v5.5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6.5L12 3z"/><path d="M9 12l2 2 4-4"/>',
    brain: '<path d="M9 4a3.5 3.5 0 0 0-3.5 3.5c0 .5.1 1 .3 1.4A3.2 3.2 0 0 0 4 11.8c0 1.4.9 2.6 2.1 3A3.5 3.5 0 0 0 9.5 19H11V4H9z"/><path d="M15 4a3.5 3.5 0 0 1 3.5 3.5c0 .5-.1 1-.3 1.4A3.2 3.2 0 0 1 20 11.8c0 1.4-.9 2.6-2.1 3A3.5 3.5 0 0 1 14.5 19H13V4h2z"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6l-12 12"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    textSize: '<path d="M4 7V5h12v2"/><path d="M10 5v14"/><path d="M7 19h6"/><path d="M16 13h6"/><path d="M19 10v9"/>',
    speaker: '<polygon points="4,9 9,9 14,5 14,19 9,15 4,15"/><path d="M17.5 8.5a5 5 0 0 1 0 7"/><path d="M19.8 6a8.5 8.5 0 0 1 0 12"/>',
    pill: '<path d="M10.5 4.5a4.5 4.5 0 0 1 6.4 6.4l-6 6a4.5 4.5 0 0 1-6.4-6.4l6-6z"/><path d="M8 8l6 6"/>',
    back: '<path d="M15 18l-6-6 6-6"/><path d="M9 12h11"/>'
  };

  function svg(name, size = 22, extraClass = '') {
    const body = SVG_PATHS[name] || SVG_PATHS.check;
    return `<svg class="sl-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function withLabel(name, text, size = 22) {
    return `<span class="icon-label-wrap">${svg(name, size)}<span>${NS.utils.escapeHtml(text)}</span></span>`;
  }

  NS.icons = { svg, withLabel };
})();
