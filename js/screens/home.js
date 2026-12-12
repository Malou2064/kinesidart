const Screens = {};

Screens.home = {
  nav: 'home',
  render() {
    const cur = Store.db.current;
    const top = Stats.leaderboard().slice(0, 3);
    const active = Store.db.tournaments.filter(t => !t.done).length;
    const count = cat => Object.values(MODES).filter(m => m.cat === cat).length;
    const I = UI.ICONS;
    const resume = cur && !cur.over ? `
      <button class="tile wide resume" data-a="resume">
        <b>Reprendre la partie</b>
        <span class="desc">${MODES[cur.modeId].icon} ${U.esc(MODES[cur.modeId].name)} · ${cur.players.map(p => U.esc(p.name)).join(', ')}</span>
        <span class="ico" style="color:var(--amber)">${I.target}</span>
      </button>` : '';
    return `
      <div class="brand-bar">
        <img src="icons/icon.svg" alt="">
        <span class="wordmark"><span class="k">Kinési</span><span class="d">dart</span></span>
        ${Screens.sync.badge()}
      </div>
      <div class="page">
        ${Install.banner()}
        <div class="home-grid">
          ${resume}
          <button class="tile coral" data-a="play" data-mode="x01" data-cat="classic">
            <b>Jouer un match</b>
            <span class="ico">${I.target}</span>
            <span class="desc">501, 301… le grand classique</span>
          </button>
          <button class="tile amber" data-a="play" data-mode="cricket" data-cat="classic">
            <b>Jouer au cricket</b>
            <span class="ico">${I.cricket}</span>
            <span class="desc">Fermez vos numéros, marquez des points</span>
          </button>
          <button class="tile violet wide" data-a="play" data-mode="killer" data-cat="fun">
            <b>Jeux de groupe</b>
            <span class="desc">${count('fun')} jeux fun : Killer, Shanghai, Golf…</span>
            <span class="ico">${I.party}</span>
          </button>
          <button class="tile dark wide" data-a="play" data-mode="bobs27" data-cat="training">
            <b>Entraînement</b>
            <span class="desc">Doubles, finishs : progresse entre deux matchs</span>
            <span class="ico">${I.bolt}</span>
          </button>
          <button class="tile blue wide" data-a="tournaments">
            <b>Tournois</b>
            <span class="desc">${active ? active + ' en cours' : 'Organise un mini-tournoi entre collègues'}</span>
            <span class="ico">${I.trophy}</span>
          </button>
          <button class="tile green small-tile" data-a="quick">
            <b>501 rapide</b>
            <span class="desc">Mêmes joueurs que la dernière fois</span>
          </button>
          <button class="tile dark small-tile" data-a="players">
            <b>Joueurs</b>
            <span class="desc">${Store.players().length} fiche${Store.players().length > 1 ? 's' : ''} · statistiques</span>
          </button>
        </div>
        ${top.length ? `
          <div class="section-title">Classement</div>
          <div class="list">
            ${top.map((r, k) => `
              <button class="list-item" data-a="player" data-id="${r.player.id}">
                <span class="display" style="width:24px;font-size:26px;color:${['var(--amber)', '#c9d1e0', '#d98c4a'][k]}">${k + 1}</span>
                ${UI.avatar(r.player)}
                <span class="grow"><b>${U.esc(r.player.name)}</b><br><span class="muted small">${r.wins} victoire${r.wins > 1 ? 's' : ''} · ${r.played} partie${r.played > 1 ? 's' : ''}</span></span>
                <span class="badge accent">${U.pct(r.wins, r.played)}</span>
              </button>`).join('')}
          </div>` : ''}
      </div>`;
  },
  actions: {
    install: () => Install.run(),
    'install-hide': () => Install.hide(),
    play(el) {
      Screens.new.initDraft(el.dataset.mode, el.dataset.cat);
      App.go('/new');
    },
    resume: () => App.go('/game'),
    tournaments: () => App.go('/tournaments'),
    players: () => App.go('/players'),
    player: el => App.go('/player/' + el.dataset.id),
    async quick() {
      const last = Store.db.lastPlayers || [];
      const players = last.map(id => Store.player(id)).filter(p => p && !p.archived);
      if (!players.length) {
        Screens.new.initDraft('x01', 'classic');
        return App.go('/new');
      }
      if (Store.db.current && !Store.db.current.over) {
        if (!(await UI.confirm('Abandonner la partie en cours ?', 'Une partie est déjà en cours.', 'Abandonner', true))) return;
      }
      const st = Engine.create('x01', players, Engine.defaults('x01'));
      Store.setCurrent(st);
      App.go('/game');
    },
  },
};
