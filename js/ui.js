// Composants d'interface réutilisables
const UI = (() => {
  const ICONS = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5" stroke-linecap="round"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>',
    cricket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    party: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21l5-14 9 9z"/><path d="M14 4c1 1 1 2.5 0 3.5M17 9c1-1 2.5-1 3.5 0M19 3v.5M21 6h-.5M12 2.5V3"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 01-10 0z"/><path d="M7 6H4a3 3 0 003 4M17 6h3a3 3 0 01-3 4M12 14v4M8 21h8M9 18h6"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18.5 14.8c1.7.8 2.8 2.6 3 5.2"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 15l3-4 3 3 4-6"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3.5 12a8.5 8.5 0 102.5-6"/><path d="M3 4v4h4M12 8v4l3 2"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
    exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M14 8l-4 4 4 4M10 12h8"/></svg>',
  };

  // Barre de navigation du bas
  function navbar(active) {
    const items = [
      ['home', '/', ICONS.home, 'Accueil'],
      ['play', '/new', ICONS.target, 'Jouer'],
      ['tournaments', '/tournaments', ICONS.trophy, 'Tournois'],
      ['players', '/players', ICONS.chart, 'Stats'],
      ['history', '/history', ICONS.history, 'Historique'],
    ];
    return `<nav class="navbar">${items.map(([k, path, ico, label]) =>
      `<button class="${k === active ? 'on' : ''} ${k === 'play' ? 'play' : ''}" data-nav="${path}">${ico}<span>${label}</span></button>`).join('')}</nav>`;
  }

  let toastTimer;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2200);
  }

  function flash(text, kind) {
    const el = document.createElement('div');
    el.className = 'flash ' + (kind || '');
    el.innerHTML = `<span>${U.esc(text)}</span>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
    if (navigator.vibrate && kind === 'bust') navigator.vibrate(120);
  }

  // Modale (feuille en bas sur mobile). Renvoie une fonction de fermeture.
  function modal(html, onAction) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-back"><div class="modal" role="dialog">${html}</div></div>`;
    const back = root.firstElementChild;
    const close = () => (root.innerHTML = '');
    back.addEventListener('click', e => {
      if (e.target === back) return close();
      const a = e.target.closest('[data-m]');
      if (a && onAction) onAction(a.dataset.m, a, close, back);
    });
    const inp = back.querySelector('input');
    if (inp) setTimeout(() => inp.focus(), 50);
    return { close, el: back };
  }

  function confirm(title, text, okLabel, danger) {
    return new Promise(resolve => {
      modal(`<h2>${U.esc(title)}</h2>${text ? `<p>${text}</p>` : ''}
        <div class="btn-col">
          <button class="btn block ${danger ? 'danger' : 'primary'}" data-m="ok">${U.esc(okLabel || 'OK')}</button>
          <button class="btn block ghost" data-m="cancel">Annuler</button>
        </div>`, (a, el, close) => {
        close();
        resolve(a === 'ok');
      });
    });
  }

  function prompt(title, value, placeholder, okLabel) {
    return new Promise(resolve => {
      const m = modal(`<h2>${U.esc(title)}</h2>
        <form data-form><input class="text-input" maxlength="24" value="${U.esc(value || '')}" placeholder="${U.esc(placeholder || '')}" autocomplete="off"></form>
        <div class="btn-col">
          <button class="btn block primary" data-m="ok">${U.esc(okLabel || 'Valider')}</button>
          <button class="btn block ghost" data-m="cancel">Annuler</button>
        </div>`, (a, el, close, back) => {
        const v = back.querySelector('input').value.trim();
        close();
        resolve(a === 'ok' && v ? v : null);
      });
      m.el.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        m.el.querySelector('[data-m=ok]').click();
      });
    });
  }

  function avatar(p, size) {
    return `<span class="avatar ${size || ''}" style="background:${p.color || '#888'};color:${U.ink(p.color)}">${U.esc(U.initials(p.name))}</span>`;
  }

  function topbar(title, opts = {}) {
    const left = opts.back !== false ? `<button class="icon-btn" data-a="back" aria-label="Retour">${ICONS.back}</button>` : '<span class="spacer-btn"></span>';
    return `<header class="topbar">${left}<h1>${U.esc(title)}${opts.sub ? `<span class="sub">${U.esc(opts.sub)}</span>` : ''}</h1>${opts.right || '<span class="spacer-btn"></span>'}</header>`;
  }

  // Variables CSS de couleur d'un joueur (fond + encre lisible)
  function pc(color) {
    return `--pc:${color};--pc-ink:${U.ink(color)}`;
  }

  // Formulaire de réglages d'un mode (simples + avancés)
  function settingField(f, val) {
    let ctl = '';
    if (f.type === 'seg') {
      ctl = `<div class="seg">${f.options.map(([v, l]) => `<button type="button" class="${v === val ? 'on' : ''}" data-set="${f.key}" data-val='${JSON.stringify(v)}'>${U.esc(l)}</button>`).join('')}</div>`;
    } else if (f.type === 'stepper') {
      ctl = `<div class="stepper"><button type="button" data-step="${f.key}" data-dir="-1">−</button><output>${val}</output><button type="button" data-step="${f.key}" data-dir="1">+</button></div>`;
    } else if (f.type === 'switch') {
      return `<div class="field"><div class="row"><label class="grow">${U.esc(f.label)}</label><button type="button" class="switch ${val ? 'on' : ''}" data-toggle="${f.key}" aria-pressed="${!!val}"></button></div>${f.hint ? `<div class="hint">${U.esc(f.hint)}</div>` : ''}</div>`;
    }
    return `<div class="field"><label>${U.esc(f.label)}</label>${ctl}${f.hint ? `<div class="hint">${U.esc(f.hint)}</div>` : ''}</div>`;
  }

  function settingsForm(modeId, settings, showAdv) {
    const m = MODES[modeId];
    const basic = m.settings.filter(f => !f.adv);
    const adv = m.settings.filter(f => f.adv);
    let html = basic.map(f => settingField(f, settings[f.key])).join('');
    if (adv.length) {
      html += `<button type="button" class="advanced-toggle" data-a="toggle-adv"><span>Paramètres avancés</span><span>${showAdv ? '▲' : '▼'}</span></button>`;
      if (showAdv) html += adv.map(f => settingField(f, settings[f.key])).join('');
    }
    return html;
  }

  // Gère un clic dans le formulaire de réglages. Renvoie true si un réglage a changé.
  function handleSettingClick(e, modeId, settings) {
    const m = MODES[modeId];
    const seg = e.target.closest('[data-set]');
    if (seg) {
      settings[seg.dataset.set] = JSON.parse(seg.dataset.val);
      return true;
    }
    const tog = e.target.closest('[data-toggle]');
    if (tog) {
      settings[tog.dataset.toggle] = !settings[tog.dataset.toggle];
      return true;
    }
    const step = e.target.closest('[data-step]');
    if (step) {
      const f = m.settings.find(x => x.key === step.dataset.step);
      const v = (settings[f.key] || 0) + (+step.dataset.dir) * (f.step || 1);
      settings[f.key] = Math.max(f.min, Math.min(f.max, v));
      return true;
    }
    return false;
  }

  return { ICONS, toast, flash, modal, confirm, prompt, avatar, topbar, navbar, pc, settingsForm, handleSettingClick };
})();
