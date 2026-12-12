Screens.players = {
  nav: 'players',
  render() {
    const board = Stats.leaderboard();
    const others = Store.players().filter(p => !board.find(r => r.player.id === p.id));
    return `
      ${UI.topbar('Joueurs', { back: false, right: `<button class="icon-btn" data-a="add" aria-label="Ajouter">${UI.ICONS.plus}</button>` })}
      <div class="page">
        ${board.length ? `
          <div class="section-title">Classement</div>
          <table class="table">
            <thead><tr><th>Joueur</th><th>J</th><th>V</th><th>%</th><th>Moy. 501</th></tr></thead>
            <tbody>${board.map((r, k) => `
              <tr data-a="player" data-id="${r.player.id}" style="cursor:pointer">
                <td><span class="row">${k + 1}. ${UI.avatar(r.player, 'sm')} ${U.esc(r.player.name)}</span></td>
                <td>${r.played}</td><td>${r.wins}</td><td>${U.pct(r.wins, r.played)}</td>
                <td>${U.avg3(r.x01.points, r.x01.darts)}</td>
              </tr>`).join('')}
            </tbody>
          </table>` : ''}
        <div class="section-title">${board.length ? 'Tous les joueurs' : 'Joueurs'}</div>
        <div class="list">
          ${Store.players().map(p => `
            <button class="list-item" data-a="player" data-id="${p.id}">
              ${UI.avatar(p)}<span class="grow"><b>${U.esc(p.name)}</b></span><span class="chev">›</span>
            </button>`).join('') || '<div class="empty">Aucun joueur pour l\'instant.<br>Crée une fiche pour chaque collègue.</div>'}
        </div>
        <div class="spacer"></div>
        <button class="btn block primary" data-a="add">Ajouter un joueur</button>
        ${others.length && board.length ? '' : ''}
      </div>`;
  },
  actions: {
    async add() {
      const name = await UI.prompt('Nouveau joueur', '', 'Prénom ou surnom', 'Créer');
      if (!name) return;
      if (Store.players().some(p => p.name.toLowerCase() === name.toLowerCase())) return UI.toast('Ce nom existe déjà');
      Store.addPlayer(name);
      App.render();
    },
    player: el => App.go('/player/' + el.dataset.id),
  },
};

Screens.player = {
  render(id) {
    const p = Store.player(id);
    if (!p) return App.go('/players', true);
    const s = Stats.forPlayer(id);
    const X = s.x01, C = s.cricket;
    const stat = (v, l, hl) => `<div class="stat ${hl ? 'hl' : ''}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
    const form = s.form.map(w => `<span class="badge dark" style="${w ? 'background:#fff;color:#0b1222' : ''}">${w ? 'V' : 'D'}</span>`).join('');
    const opp = Object.entries(s.opponents).sort((a, b) => (b[1].w + b[1].l) - (a[1].w + a[1].l));
    const modes = Object.entries(s.byMode).sort((a, b) => b[1].played - a[1].played);
    return `
      ${UI.topbar(p.name, { right: `<button class="icon-btn" data-a="menu" aria-label="Options">${UI.ICONS.more}</button>` })}
      <div class="page">
        <div class="winner-card row" style="${UI.pc(p.color)};text-align:left;gap:16px">
          <span class="avatar lg" style="background:rgba(255,255,255,.92);color:#0b1222">${U.esc(U.initials(p.name))}</span>
          <div class="grow"><h2 style="font-size:40px;margin:0">${U.esc(p.name)}</h2>
            <div class="meta" style="margin-top:2px">${s.played} partie${s.played > 1 ? 's' : ''} · ${s.wins} victoire${s.wins > 1 ? 's' : ''}${X.games ? ` · moy. ${U.avg3(X.points, X.darts)}` : ''}</div>
            ${form ? `<div style="margin-top:8px;display:flex;gap:4px;flex-wrap:wrap">${form}</div>` : ''}
          </div>
        </div>

        <div class="section-title">Général</div>
        <div class="stats-grid">
          ${stat(s.played, 'Parties')}
          ${stat(s.wins, 'Victoires')}
          ${stat(U.pct(s.wins, s.played), 'Taux de victoire')}
        </div>

        ${X.games ? `
          <div class="section-title">X01</div>
          <div class="stats-grid">
            ${stat(U.avg3(X.points, X.darts), 'Moyenne (3 fl.)', true)}
            ${stat(U.avg3(X.f9p, X.f9d), 'Moyenne 9 premières')}
            ${stat(X.bestCo || '–', 'Meilleur finish')}
            ${stat(U.pct(X.coH, X.coA), 'Réussite au finish')}
            ${stat(X.bestLeg || '–', 'Meilleure manche (fl.)')}
            ${stat(X.s180, '180')}
            ${stat(X.s140, '140+')}
            ${stat(X.s100, '100+')}
          </div>` : ''}

        ${C.games ? `
          <div class="section-title">Cricket</div>
          <div class="stats-grid">
            ${stat(C.games, 'Parties')}
            ${stat(C.darts ? (C.marks / C.darts * 3).toFixed(2) : '–', 'Marques par tour')}
          </div>` : ''}

        ${opp.length ? `
          <div class="section-title">Face-à-face</div>
          <table class="table"><thead><tr><th>Adversaire</th><th>V</th><th>D</th></tr></thead>
          <tbody>${opp.map(([oid, h]) => `<tr><td>${U.esc((Store.player(oid) || h).name)}</td><td>${h.w}</td><td>${h.l}</td></tr>`).join('')}</tbody></table>` : ''}

        ${modes.length ? `
          <div class="section-title">Par mode de jeu</div>
          <table class="table"><thead><tr><th>Mode</th><th>J</th><th>V</th></tr></thead>
          <tbody>${modes.map(([mid, b]) => `<tr><td>${MODES[mid] ? MODES[mid].icon + ' ' + U.esc(MODES[mid].name) : mid}</td><td>${b.played}</td><td>${b.wins}</td></tr>`).join('')}</tbody></table>` : ''}

        ${!s.played && !X.games ? '<div class="empty">Pas encore de partie jouée.</div>' : ''}
      </div>`;
  },
  actions: {
    menu(el, id) {
      const p = Store.player(id);
      UI.modal(`<h2>${U.esc(p.name)}</h2>
        <div class="section-title">Couleur</div>
        <div class="chips">${U.COLORS.map(c => `<button class="avatar" data-m="color" data-c="${c}" style="background:${c};${c === p.color ? 'outline:3px solid #fff;outline-offset:2px' : ''}"></button>`).join('')}</div>
        <div class="btn-col">
          <button class="btn block" data-m="rename">Renommer</button>
          <button class="btn block danger" data-m="archive">Retirer ce joueur</button>
          <button class="btn block ghost" data-m="close">Fermer</button>
        </div>`, async (a, b, close) => {
        if (a === 'color') {
          Store.updatePlayer(id, { color: b.dataset.c });
          close();
          return App.render();
        }
        close();
        if (a === 'rename') {
          const n = await UI.prompt('Renommer', p.name, '', 'Enregistrer');
          if (n) Store.updatePlayer(id, { name: n });
          App.render();
        }
        if (a === 'archive') {
          if (await UI.confirm('Retirer ' + p.name + ' ?', 'Le joueur n\'apparaîtra plus dans les listes. Son historique est conservé.', 'Retirer', true)) {
            Store.archivePlayer(id);
            App.go('/players', true);
          }
        }
      });
    },
  },
};
