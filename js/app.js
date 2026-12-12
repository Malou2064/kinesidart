// Routeur et démarrage de l'appli
const App = {
  route: { name: 'home', param: null },
  prev: null,
  cur: null,

  parse() {
    const h = location.hash.replace(/^#/, '') || '/';
    const parts = h.split('?')[0].split('/').filter(Boolean);
    return { path: h, name: parts[0] || 'home', param: parts[1] ? decodeURIComponent(parts[1]) : null };
  },

  go(path, replace) {
    if (replace) location.replace('#' + path);
    else location.hash = path;
  },

  render(newRoute) {
    const r = this.parse();
    this.route = r;
    const screen = Screens[r.name] || Screens.home;
    const main = document.querySelector('.game-main');
    const keepScroll = !newRoute && main ? main.scrollTop : null;
    clearTimeout(Screens.game.botTimer); Screens.game.botTimer = null;
    const html = screen.render(r.param);
    if (html === undefined) return; // redirection en cours
    const root = document.getElementById('app');
    root.className = screen.nav ? 'with-nav' : '';
    root.innerHTML = html + (screen.nav ? UI.navbar(screen.nav) : '');
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (newRoute) window.scrollTo(0, 0);
    if (keepScroll !== null) {
      const m2 = document.querySelector('.game-main');
      if (m2) m2.scrollTop = keepScroll;
    }
    if (screen.afterRender) screen.afterRender(r.param);
  },

  onClick(e) {
    const r = this.route;
    const screen = Screens[r.name] || Screens.home;
    if (r.name === 'game' && !Store.db.current) return;
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      if (nav.dataset.nav === '/new') Screens.new.draft = null;
      if (nav.dataset.nav !== this.parse().path) this.go(nav.dataset.nav);
      return;
    }
    if (screen.onClick && screen.onClick(e)) return;
    const a = e.target.closest('[data-a]');
    if (!a) return;
    if (a.tagName === 'A') e.preventDefault();
    const act = a.dataset.a;
    if (act === 'back') {
      if (this.prev !== null) history.back();
      else this.go('/', true);
      return;
    }
    const fn = screen.actions && screen.actions[act];
    if (fn) fn.call(screen.actions, a, r.param);
  },

  start() {
    window.addEventListener('hashchange', () => {
      this.prev = this.cur;
      this.cur = this.parse().path;
      this.render(true);
    });
    document.getElementById('app').addEventListener('click', e => this.onClick(e));
    document.addEventListener('keydown', e => {
      if (this.route.name === 'game') Screens.game.onKey(e);
    });
    this.cur = this.parse().path;
    this.render(true);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    // demande au navigateur de ne pas effacer les données (Safari les efface sinon après 7 jours sans visite)
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    // synchronisation en ligne : on rafraîchit l'écran quand des données arrivent
    Sync.onChange(applied => {
      const n = this.route.name;
      if (n === 'game' || n === 'order' || document.querySelector('.modal')) return;
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return; // on ne coupe pas une saisie
      if (applied || n === 'sync' || n === 'home') this.render();
    });
    Sync.start();
  },
};

App.start();
