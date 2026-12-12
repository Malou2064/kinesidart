// Écran « Nouvelle partie » : mode, joueurs (seul / équipes / robot), réglages
const CAT_TITLES = { classic: 'Match', fun: 'Jeux de groupe', training: 'Entraînement' };
const TEAM_COLORS = ['#1f5fe0', '#ff5a3c', '#1fbf75', '#9b5cf6'];

Screens.new = {
  draft: null,
  initDraft(modeId, cat) {
    const id = modeId || (this.draft && this.draft.modeId) || 'x01';
    const prev = this.draft;
    this.draft = {
      modeId: id,
      cat: cat || null,
      playerIds: (prev ? prev.playerIds : (Store.db.lastPlayers || [])).filter(pid => this.find(pid, prev)),
      bots: prev ? prev.bots : [],
      teamMode: prev ? prev.teamMode : false,
      nTeams: prev ? prev.nTeams : 2,
      teamOf: prev ? prev.teamOf : {},
      settings: Object.assign(Engine.defaults(id), Store.lastSetup(id) || {}),
      adv: false,
      shuffle: false,
    };
  },
  // Joueur enregistré ou robot ajouté à la partie
  find(id, d = this.draft) {
    const p = Store.player(id);
    if (p && !p.archived) return p;
    return d && d.bots ? d.bots.find(b => b.id === id) : null;
  },
  teamsOf(d) {
    const teams = [...Array(d.nTeams)].map(() => []);
    d.playerIds.forEach(id => {
      const k = d.teamOf[id] ?? 0;
      if (teams[k]) teams[k].push(this.find(id));
    });
    return teams;
  },
  // Nombre de « camps » (joueurs ou équipes) et validité
  check(d, m) {
    if (d.teamMode) {
      const teams = this.teamsOf(d).filter(t => t.length);
      if (teams.length < 2) return { ok: false, msg: 'Forme au moins 2 équipes' };
      if (teams.length > m.max) return { ok: false, msg: `${m.max} équipes maximum` };
      return { ok: true };
    }
    const n = d.playerIds.length;
    if (n < m.min) return { ok: false, msg: `Choisis ${m.min > 1 ? m.min + ' joueurs' : 'un joueur'}` };
    if (n > m.max) return { ok: false, msg: `${m.max} joueurs maximum` };
    return { ok: true };
  },
  render() {
    if (!this.draft) this.initDraft();
    const d = this.draft, m = MODES[d.modeId];
    const pool = Store.players().concat(d.bots);
    const nSel = d.playerIds.length;
    const chk = this.check(d, m);
    const cats = d.cat ? MODE_CATS.filter(([c]) => c === d.cat) : MODE_CATS;
    const I = UI.ICONS;
    const teams = d.teamMode ? this.teamsOf(d) : [];
    return `
      ${UI.topbar(d.cat ? CAT_TITLES[d.cat] : 'Nouvelle partie')}
      <div class="page">
        <div class="card">
          <div class="card-title">${I.target} Jeu</div>
          ${cats.map(([cat, label]) => `
            ${cats.length > 1 ? `<div class="muted small" style="font-weight:700;margin:12px 2px 8px;text-transform:uppercase;letter-spacing:.06em">${label}</div>` : ''}
            <div class="mode-grid">
              ${Object.values(MODES).filter(x => x.cat === cat).map(x => `
                <button class="mode-card ${x.id === d.modeId ? 'selected' : ''}" data-a="mode" data-id="${x.id}">
                  <span class="ico">${x.icon}</span><b>${U.esc(x.name)}</b>
                </button>`).join('')}
            </div>`).join('')}
          <div class="mode-desc"><b>${U.esc(m.name)}</b> — ${U.esc(m.desc)} · <a href="#" data-a="rules">Règles</a></div>
          ${d.cat ? `<div class="mode-desc"><a href="#" data-a="all-modes">Voir tous les modes de jeu</a></div>` : ''}
        </div>

        <div class="spacer"></div>
        <div class="card">
          <div class="card-title">${I.users} Joueurs <span class="muted" style="font-family:var(--body);font-size:15px;font-weight:700;margin-left:auto">${nSel} sélectionné${nSel > 1 ? 's' : ''}</span></div>
          ${m.max >= 2 ? `<div class="seg" style="margin-bottom:16px">
            <button class="${d.teamMode ? '' : 'on'}" data-a="teammode" data-v="0">Joueur seul</button>
            <button class="${d.teamMode ? 'on' : ''}" data-a="teammode" data-v="1">Équipes</button>
          </div>` : ''}
          <div class="player-pick">
            ${pool.map(p => {
              const k = d.playerIds.indexOf(p.id);
              const t = d.teamOf[p.id] ?? 0;
              const badge = k < 0 ? '' : d.teamMode
                ? `<span class="order" style="background:${TEAM_COLORS[t]}">${t + 1}</span>`
                : `<span class="order">${k + 1}</span>`;
              return `<button class="pp ${k >= 0 ? 'on' : ''}" data-a="toggle-player" data-id="${p.id}">
                ${UI.avatar(p)}${badge}<span class="name">${p.bot ? '🤖 ' : ''}${U.esc(p.bot ? Bot.LEVELS[p.level] : p.name)}</span></button>`;
            }).join('')}
            <button class="pp add" data-a="new-player"><span class="avatar">+</span><span class="name">Ajouter</span></button>
            <button class="pp add" data-a="add-bot"><span class="avatar" style="font-size:24px">🤖</span><span class="name">Robot</span></button>
          </div>
          ${d.teamMode ? `
            <div class="field" style="border-top:1px solid var(--line);margin-top:14px">
              <div class="row"><label class="grow">Nombre d'équipes</label>
                <div class="stepper"><button type="button" data-a="nteams" data-dir="-1">−</button><output>${d.nTeams}</output><button type="button" data-a="nteams" data-dir="1">+</button></div></div>
              ${teams.map((t, k) => `<div class="row small" style="font-weight:700"><span class="avatar sm" style="background:${TEAM_COLORS[k]};color:#fff">${k + 1}</span>
                <span class="grow">${t.length ? t.map(p => U.esc(p.name)).join(' & ') : '<span class="muted">vide</span>'}</span></div>`).join('')}
              <div class="hint">Touche un joueur sélectionné pour le changer d'équipe ; après la dernière équipe, il est retiré. Les membres d'une équipe lancent à tour de rôle.</div>
              <button class="btn ghost" data-a="random-teams" style="min-height:40px;font-size:14px;align-self:flex-start">Répartir au hasard</button>
            </div>` : `
            <div class="field" style="border-top:1px solid var(--line);margin-top:14px;padding-bottom:0">
              <div class="row"><label class="grow">Ordre aléatoire</label><button type="button" class="switch ${d.shuffle ? 'on' : ''}" data-a="shuffle"></button></div>
              <div class="hint">${m.min > 1 ? `De ${m.min} à ${m.max} joueurs.` : `1 à ${m.max} joueurs.`} Sinon, on joue dans l'ordre de sélection.</div>
            </div>`}
        </div>

        <div class="spacer"></div>
        <div class="card">
          <div class="card-title">${I.sliders} Paramètres de jeu</div>
          ${UI.settingsForm(d.modeId, d.settings, d.adv)}
          <div style="margin-top:12px"><button class="btn ghost" data-a="reset" style="min-height:38px;font-size:14px">Réglages par défaut</button></div>
        </div>

        <div class="sticky-cta">
          <button class="btn block coral big" data-a="start" ${chk.ok ? '' : 'disabled'}>${chk.ok ? 'Commencer le jeu' : chk.msg}</button>
        </div>
      </div>`;
  },
  onClick(e) {
    if (UI.handleSettingClick(e, this.draft.modeId, this.draft.settings)) {
      App.render();
      return true;
    }
  },
  actions: {
    mode(el) {
      const d = Screens.new.draft;
      d.modeId = el.dataset.id;
      d.settings = Object.assign(Engine.defaults(d.modeId), Store.lastSetup(d.modeId) || {});
      d.adv = false;
      App.render();
    },
    'all-modes'() {
      Screens.new.draft.cat = null;
      App.render();
    },
    teammode(el) {
      const d = Screens.new.draft;
      d.teamMode = el.dataset.v === '1';
      if (d.teamMode) Screens.new.actions['random-teams'](null, true);
      App.render();
    },
    nteams(el) {
      const d = Screens.new.draft;
      d.nTeams = Math.max(2, Math.min(4, d.nTeams + (+el.dataset.dir)));
      d.playerIds.forEach(id => { if ((d.teamOf[id] ?? 0) >= d.nTeams) d.teamOf[id] = d.nTeams - 1; });
      App.render();
    },
    'random-teams'(el, silent) {
      const d = Screens.new.draft;
      U.shuffle(d.playerIds).forEach((id, k) => (d.teamOf[id] = k % d.nTeams));
      if (!silent) App.render();
    },
    'toggle-player'(el) {
      const d = Screens.new.draft, ids = d.playerIds, id = el.dataset.id;
      const k = ids.indexOf(id);
      if (k < 0) {
        ids.push(id);
        if (d.teamMode) {
          // dans l'équipe la moins remplie
          const sizes = [...Array(d.nTeams)].map((_, t) => ids.filter(x => x !== id && (d.teamOf[x] ?? 0) === t).length);
          d.teamOf[id] = sizes.indexOf(Math.min(...sizes));
        }
      } else if (d.teamMode && (d.teamOf[id] ?? 0) < d.nTeams - 1) {
        d.teamOf[id] = (d.teamOf[id] ?? 0) + 1;
      } else {
        ids.splice(k, 1);
      }
      App.render();
    },
    async 'new-player'() {
      const name = await UI.prompt('Nouveau joueur', '', 'Prénom ou surnom', 'Ajouter');
      if (!name) return;
      const ex = Store.players().find(p => p.name.toLowerCase() === name.toLowerCase());
      const p = ex || Store.addPlayer(name);
      if (!Screens.new.draft.playerIds.includes(p.id)) Screens.new.actions['toggle-player']({ dataset: { id: p.id } });
      else App.render();
    },
    'add-bot'() {
      UI.modal(`<h2>🤖 Ajouter un robot</h2><p>Choisis son niveau. Il lance tout seul quand c'est son tour.</p>
        <div class="btn-col">${Object.entries(Bot.LEVELS).map(([lv, name]) => `<button class="btn block" data-m="${lv}">Niveau ${lv} · ${name}</button>`).join('')}
        <button class="btn block ghost" data-m="close">Annuler</button></div>`, (a, el, close) => {
        close();
        if (a === 'close') return;
        const d = Screens.new.draft, bot = Bot.make(+a);
        if (!d.bots.find(b => b.id === bot.id)) d.bots.push(bot);
        if (!d.playerIds.includes(bot.id)) Screens.new.actions['toggle-player']({ dataset: { id: bot.id } });
        else App.render();
      });
    },
    shuffle() {
      Screens.new.draft.shuffle = !Screens.new.draft.shuffle;
      App.render();
    },
    'toggle-adv'() {
      Screens.new.draft.adv = !Screens.new.draft.adv;
      App.render();
    },
    reset() {
      const d = Screens.new.draft;
      d.settings = Engine.defaults(d.modeId);
      Store.setLastSetup(d.modeId, null);
      App.render();
    },
    rules() {
      Screens.game.showRules(Screens.new.draft.modeId);
    },
    async start() {
      const S = Screens.new, d = S.draft;
      if (Store.db.current && !Store.db.current.over) {
        if (!(await UI.confirm('Abandonner la partie en cours ?', 'Une autre partie n\'est pas terminée.', 'Abandonner', true))) return;
      }
      Store.setLastSetup(d.modeId, d.settings);
      Store.db.lastPlayers = d.playerIds.filter(id => Store.player(id));
      Store.save();
      if (d.teamMode) {
        Screens.order.open({ modeId: d.modeId, settings: d.settings, teams: S.teamsOf(d).filter(t => t.length) });
      } else {
        let players = d.playerIds.map(id => S.find(id));
        if (d.shuffle) players = U.shuffle(players);
        Screens.order.open({ modeId: d.modeId, settings: d.settings, players });
      }
    },
  },
};

// « Qui lance d'abord ? » : lancer pour le bull, tirage au sort, ou ordre tel quel
Screens.order = {
  pending: null,
  drawn: null,
  open(p) {
    const n = p.teams ? p.teams.length : p.players.length;
    if (n < 2) return this.launch(p, 0);
    this.pending = p;
    this.drawn = null;
    App.go('/order');
  },
  sides(p) {
    return p.teams
      ? p.teams.map((t, k) => ({ name: t.map(x => x.name).join(' & '), color: TEAM_COLORS[k] }))
      : p.players.map(x => ({ name: x.name, color: x.color }));
  },
  launch(p, first) {
    const rot = a => a.slice(first).concat(a.slice(0, first));
    const st = p.teams
      ? Engine.create(p.modeId, null, p.settings, p.meta, rot(p.teams))
      : Engine.create(p.modeId, rot(p.players), p.settings, p.meta);
    Store.setCurrent(st);
    this.pending = null;
    App.go('/game', true);
  },
  render() {
    const p = this.pending;
    if (!p) return App.go('/', true);
    const sides = this.sides(p);
    const btn = (s, k, extra = '') => `<button class="side" data-a="first" data-k="${k}" style="${UI.pc(s.color)}${extra}">${U.esc(s.name)}</button>`;
    return `
      ${UI.topbar('Qui lance d\'abord ?')}
      <div class="page">
        <div class="tile dark" style="min-height:0;cursor:default">
          <span class="ico">${UI.ICONS.target}</span>
          <b>Lancer pour le bull</b>
          <span class="desc" style="margin-top:4px">Chacun lance une fléchette vers le centre. Touche celui qui est le plus proche :</span>
          <div class="sides">${sides.map((s, k) => btn(s, k)).join('')}</div>
        </div>
        <div class="spacer"></div>
        <div class="tile violet" style="min-height:0;cursor:default">
          <span class="ico">${UI.ICONS.party}</span>
          <b>Tirage au sort</b>
          <span class="desc" style="margin-top:4px">${this.drawn === null ? 'Pile ou face version Kinésidart : le hasard choisit qui commence.' : `<span class="display" style="font-size:30px">${U.esc(sides[this.drawn].name)} commence !</span>`}</span>
          <div class="sides" data-draw>${sides.map((s, k) => `<span class="side ${this.drawn === k ? 'win' : ''}" style="${UI.pc(s.color)}">${U.esc(s.name)}</span>`).join('')}</div>
          ${this.drawn === null
            ? '<button class="btn block" data-a="draw" style="background:#fff;color:#170a2e;margin-top:12px">Tirer au sort</button>'
            : `<button class="btn block" data-a="first" data-k="${this.drawn}" style="background:#fff;color:#170a2e;margin-top:12px">Commencer</button>`}
        </div>
        <div class="spacer"></div>
        <button class="btn block ghost" data-a="first" data-k="0">Passer et démarrer (${U.esc(sides[0].name)} commence)</button>
      </div>`;
  },
  actions: {
    first(el) {
      const O = Screens.order;
      O.launch(O.pending, +el.dataset.k);
    },
    draw() {
      const O = Screens.order, n = O.sides(O.pending).length;
      const win = Math.floor(Math.random() * n);
      const box = document.querySelector('[data-draw]');
      const items = [...box.children];
      let step = 0;
      const total = n * 3 + win + 1;
      const tick = () => {
        items.forEach((it, k) => it.classList.toggle('win', k === step % n));
        step++;
        if (step < total) setTimeout(tick, 60 + step * 12);
        else {
          O.drawn = win;
          setTimeout(() => App.render(), 350);
        }
      };
      tick();
    },
  },
};
