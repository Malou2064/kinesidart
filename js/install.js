// Installation sur l'écran d'accueil du téléphone / de la tablette.
// Android (Chrome, Edge, Samsung…) : fenêtre d'installation native.
// iPhone / iPad : pas d'installation automatique possible, on affiche la marche à suivre.
const Install = (() => {
  let deferred = null; // événement « beforeinstallprompt » mis de côté
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const iosSafari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const mobile = ios || /Android/.test(ua) || matchMedia('(pointer: coarse)').matches;
  const HIDE_KEY = 'kinesidart.installHidden';

  const SHARE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-5px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1"/></svg>';
  const ADD_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="vertical-align:-5px"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  const PHONE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M12 8v6M9.5 11.5L12 14l2.5-2.5M10.5 18.5h3"/></svg>';

  function installed() {
    return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  }
  function hidden() {
    return Date.now() < +(localStorage.getItem(HIDE_KEY) || 0);
  }
  // Bandeau affiché sur téléphone / tablette tant que l'appli n'est pas installée
  function visible() {
    return !installed() && !hidden() && (!!deferred || mobile);
  }

  function banner() {
    if (!visible()) return '';
    return `<div class="install-bar">
      <span class="ico">${PHONE_ICON}</span>
      <span class="txt"><b>Installe l'appli</b><small>Sur l'écran d'accueil, en plein écran, même hors connexion</small></span>
      <button class="go" data-a="install">Installer</button>
      <button class="x" data-a="install-hide" aria-label="Masquer">${UI.ICONS.close}</button>
    </div>`;
  }

  async function run() {
    if (deferred) {
      const e = deferred;
      deferred = null;
      e.prompt();
      const choice = await e.userChoice.catch(() => null);
      if (choice && choice.outcome === 'accepted') UI.toast('Kinesidart s\'installe sur ton écran d\'accueil 🎯');
      App.render();
      return;
    }
    let steps;
    if (iosSafari) {
      steps = `<ol class="steps">
        <li>Touche le bouton <b>Partager</b> ${SHARE_ICON} en bas de Safari (en haut sur iPad).</li>
        <li>Fais défiler et choisis <b>« Sur l'écran d'accueil »</b> ${ADD_ICON}.</li>
        <li>Touche <b>Ajouter</b> : l'icône Kinesidart apparaît avec tes applis.</li></ol>`;
    } else if (ios) {
      steps = `<ol class="steps">
        <li>Touche le bouton <b>Partager</b> ${SHARE_ICON} de ton navigateur.</li>
        <li>Choisis <b>« Sur l'écran d'accueil »</b> ${ADD_ICON}.</li></ol>
        <p>Si l'option n'apparaît pas, ouvre cette page dans <b>Safari</b> et recommence.</p>`;
    } else {
      steps = `<ol class="steps">
        <li>Ouvre le menu du navigateur <b>⋮</b> (en haut à droite).</li>
        <li>Choisis <b>« Installer l'application »</b> ou <b>« Ajouter à l'écran d'accueil »</b>.</li></ol>
        <p>Avec Chrome, la fenêtre d'installation apparaît parfois après quelques secondes sur la page : retouche alors « Installer ».</p>`;
    }
    UI.modal(`<h2>📲 Installer Kinesidart</h2>${steps}
      <p>Ouvre ensuite l'appli depuis son icône : elle s'affiche en plein écran et garde tes données.</p>
      <div class="btn-col"><button class="btn block" data-m="close">J'ai compris</button></div>`, (a, el, close) => close());
  }

  function hide() {
    localStorage.setItem(HIDE_KEY, String(Date.now() + 14 * 24 * 3600 * 1000)); // 2 semaines
    App.render();
  }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    if (typeof App !== 'undefined' && App.route && App.route.name === 'home') App.render();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    if (typeof App !== 'undefined' && App.route) App.render();
  });

  return { banner, run, hide, installed, visible };
})();
