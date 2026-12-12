// Mini-tournois : élimination directe ou championnat (tous contre tous)
const Tournaments = {
  create({ name, format, modeId, settings, playerIds, shuffle, final, double }) {
    const ids = shuffle ? U.shuffle(playerIds) : playerIds.slice();
    const t = { id: U.uid(), name, format, modeId, settings, playerIds: ids, matches: [], createdAt: Date.now(), done: false, champion: null, final: !!final, double: !!double };
    if (format === 'ko') this.buildKO(t, ids);
    else this.buildRR(t, ids);
    this.autoAdvance(t);
    return t;
  },

  buildKO(t, ids) {
    let size = 2;
    while (size < ids.length) size *= 2;
    const slots = ids.concat(Array(size - ids.length).fill(null));
    const rounds = Math.log2(size);
    t.rounds = rounds;
    for (let k = 0; k < size / 2; k++) {
      t.matches.push({ id: U.uid(), round: 1, pos: k, a: slots[k], b: slots[size - 1 - k], winner: null });
    }
    for (let r = 2; r <= rounds; r++) {
      for (let k = 0; k < size / Math.pow(2, r); k++) t.matches.push({ id: U.uid(), round: r, pos: k, a: null, b: null, winner: null });
    }
  },

  buildRR(t, ids) {
    const list = ids.slice();
    if (list.length % 2) list.push(null);
    const n = list.length;
    let round = 1;
    const legs = t.double ? 2 : 1;
    for (let leg = 0; leg < legs; leg++) {
      const arr = list.slice();
      for (let r = 0; r < n - 1; r++) {
        for (let k = 0; k < n / 2; k++) {
          let a = arr[k], b = arr[n - 1 - k];
          if (leg === 1) [a, b] = [b, a];
          if (a && b) t.matches.push({ id: U.uid(), round, a, b, winner: null });
        }
        arr.splice(1, 0, arr.pop());
        round++;
      }
    }
    t.rounds = round - 1;
  },

  // Fait avancer les exemptés (bye) et détecte la fin du tournoi
  autoAdvance(t) {
    if (t.format === 'ko') {
      let changed = true;
      while (changed) {
        changed = false;
        for (const m of t.matches) {
          if (m.winner) continue;
          if (m.round === 1 && (m.a === null || m.b === null)) {
            m.winner = m.a || m.b;
            m.bye = true;
            changed = true;
          }
          if (m.winner) this.feed(t, m);
        }
      }
      const fin = t.matches.find(m => m.round === t.rounds);
      if (fin && fin.winner) {
        t.done = true;
        t.champion = fin.winner;
      }
    } else {
      const pool = t.matches.filter(m => m.round !== 'F');
      if (pool.every(m => m.winner)) {
        const fin = t.matches.find(m => m.round === 'F');
        if (t.final && t.playerIds.length > 2) {
          const st = this.standings(t);
          if (!fin) t.matches.push({ id: U.uid(), round: 'F', a: st[0].id, b: st[1].id, winner: null });
          else if (fin.winner) {
            t.done = true;
            t.champion = fin.winner;
          }
        } else {
          t.done = true;
          t.champion = this.standings(t)[0].id;
        }
      }
    }
  },

  feed(t, m) {
    if (t.format !== 'ko' || m.round >= t.rounds) return;
    const next = t.matches.find(x => x.round === m.round + 1 && x.pos === Math.floor(m.pos / 2));
    if (m.pos % 2 === 0) next.a = m.winner; else next.b = m.winner;
  },

  standings(t) {
    const rows = {};
    t.playerIds.forEach(id => (rows[id] = { id, p: 0, w: 0, l: 0, lf: 0, la: 0 }));
    t.matches.filter(m => m.round !== 'F' && m.winner).forEach(m => {
      const lw = m.winner === m.a ? m.b : m.a;
      rows[m.winner].p++; rows[m.winner].w++;
      rows[lw].p++; rows[lw].l++;
      const [sa, sb] = m.legs || [m.winner === m.a ? 1 : 0, m.winner === m.b ? 1 : 0];
      rows[m.a].lf += sa; rows[m.a].la += sb;
      rows[m.b].lf += sb; rows[m.b].la += sa;
    });
    return Object.values(rows).sort((x, y) => y.w - x.w || (y.lf - y.la) - (x.lf - x.la) || y.lf - x.lf);
  },

  recordResult(meta, rec) {
    const t = Store.tournament(meta.tournamentId);
    if (!t) return;
    const m = t.matches.find(x => x.id === meta.matchId);
    if (!m || m.winner) return;
    m.winner = rec.winnerId;
    m.recordId = rec.id;
    const ia = rec.players.findIndex(p => p.id === m.a), ib = rec.players.findIndex(p => p.id === m.b);
    const sc = rec.useSets ? rec.sets : rec.legs;
    m.legs = [sc[ia], sc[ib]];
    this.feed(t, m);
    this.autoAdvance(t);
    Store.save();
  },

  roundName(t, r) {
    if (r === 'F') return 'Finale';
    if (t.format !== 'ko') return 'Journée ' + r;
    const left = t.rounds - r;
    return ['Finale', 'Demi-finales', 'Quarts de finale', 'Huitièmes'][left] || 'Tour ' + r;
  },
};

Screens.tournaments = {
  nav: 'tournaments',
  render() {
    const list = Store.db.tournaments;
    return `
      ${UI.topbar('Tournois', { back: false })}
      <div class="page">
        <button class="btn block coral big" data-a="new">🏆 Créer un tournoi</button>
        <div class="section-title">Tournois</div>
        <div class="list">
          ${list.map(t => {
            const champ = t.champion && Store.player(t.champion);
            const left = t.matches.filter(m => !m.winner).length;
            return `<button class="list-item" data-a="open" data-id="${t.id}">
              <span style="font-size:22px">${t.done ? '🏆' : '⏳'}</span>
              <span class="grow"><b>${U.esc(t.name)}</b><br><span class="muted small">${MODES[t.modeId].name} · ${t.format === 'ko' ? 'Élimination directe' : 'Championnat'} · ${t.playerIds.length} joueurs</span></span>
              <span class="small ${t.done ? '' : 'muted'}">${t.done ? U.esc(champ ? champ.name : '') : left + ' match' + (left > 1 ? 's' : '')}</span>
            </button>`;
          }).join('') || '<div class="empty">Aucun tournoi pour l\'instant.</div>'}
        </div>
      </div>`;
  },
  actions: {
    new: () => App.go('/tournament-new'),
    open: el => App.go('/tournament/' + el.dataset.id),
  },
};

Screens['tournament-new'] = {
  draft: null,
  render() {
    if (!this.draft) {
      const n = Store.db.tournaments.length + 1;
      this.draft = { name: 'Tournoi #' + n, format: 'ko', modeId: 'x01', settings: Engine.defaults('x01'), playerIds: [], adv: false, shuffle: true, final: false, double: false };
    }
    const d = this.draft;
    const modes = Object.values(MODES).filter(m => m.min <= 2 && m.max >= 2);
    const ok = d.playerIds.length >= (d.format === 'ko' ? 2 : 3);
    const I = UI.ICONS;
    return `
      ${UI.topbar('Nouveau tournoi')}
      <div class="page">
        <div class="card">
          <div class="card-title">${I.trophy} Tournoi</div>
          <input class="text-input" data-name maxlength="40" value="${U.esc(d.name)}">
          <div class="field" style="padding-bottom:0"><div class="seg">
            <button class="${d.format === 'ko' ? 'on' : ''}" data-a="format" data-v="ko">Élimination directe</button>
            <button class="${d.format === 'rr' ? 'on' : ''}" data-a="format" data-v="rr">Championnat</button>
          </div><div class="hint">${d.format === 'ko' ? 'Le perdant de chaque match est éliminé. Exempts automatiques si le nombre de joueurs n\'est pas une puissance de 2.' : 'Tout le monde affronte tout le monde. Classement aux victoires puis à la différence de manches.'}</div></div>
          ${d.format === 'rr' ? `
            <div class="field"><div class="row"><label class="grow">Finale entre les 2 premiers</label><button class="switch ${d.final ? 'on' : ''}" data-a="opt" data-v="final"></button></div></div>
            <div class="field"><div class="row"><label class="grow">Matchs aller-retour</label><button class="switch ${d.double ? 'on' : ''}" data-a="opt" data-v="double"></button></div></div>` : ''}
          <div class="field" style="padding-bottom:0"><div class="row"><label class="grow">Tirage au sort</label><button class="switch ${d.shuffle ? 'on' : ''}" data-a="opt" data-v="shuffle"></button></div></div>
        </div>

        <div class="spacer"></div>
        <div class="card">
          <div class="card-title">${I.users} Joueurs <span class="muted" style="font-family:var(--body);font-size:15px;font-weight:700;margin-left:auto">${d.playerIds.length}</span></div>
          <div class="player-pick">
            ${Store.players().map(p => `<button class="pp ${d.playerIds.includes(p.id) ? 'on' : ''}" data-a="player" data-id="${p.id}">${UI.avatar(p)}<span class="name">${U.esc(p.name)}</span></button>`).join('')}
            <button class="pp add" data-a="new-player"><span class="avatar">+</span><span class="name">Ajouter</span></button>
          </div>
        </div>

        <div class="spacer"></div>
        <div class="card">
          <div class="card-title">${I.target} Jeu</div>
          <div class="mode-grid">
            ${modes.map(m => `<button class="mode-card ${m.id === d.modeId ? 'selected' : ''}" data-a="mode" data-id="${m.id}"><span class="ico">${m.icon}</span><b>${U.esc(m.name)}</b></button>`).join('')}
          </div>
          <div class="spacer"></div>
          ${UI.settingsForm(d.modeId, d.settings, d.adv)}
        </div>

        <div class="sticky-cta">
          <button class="btn block coral big" data-a="create" ${ok ? '' : 'disabled'}>${ok ? 'Créer le tournoi' : `Choisis au moins ${d.format === 'ko' ? 2 : 3} joueurs`}</button>
        </div>
      </div>`;
  },
  onClick(e) {
    const d = this.draft;
    const inp = document.querySelector('[data-name]');
    if (inp) d.name = inp.value;
    if (UI.handleSettingClick(e, d.modeId, d.settings)) {
      App.render();
      return true;
    }
  },
  actions: {
    format(el) { Screens['tournament-new'].draft.format = el.dataset.v; App.render(); },
    opt(el) { const d = Screens['tournament-new'].draft; d[el.dataset.v] = !d[el.dataset.v]; App.render(); },
    'toggle-adv'() { const d = Screens['tournament-new'].draft; d.adv = !d.adv; App.render(); },
    mode(el) {
      const d = Screens['tournament-new'].draft;
      d.modeId = el.dataset.id;
      d.settings = Object.assign(Engine.defaults(d.modeId), Store.lastSetup(d.modeId) || {});
      App.render();
    },
    player(el) {
      const ids = Screens['tournament-new'].draft.playerIds, k = ids.indexOf(el.dataset.id);
      if (k >= 0) ids.splice(k, 1); else ids.push(el.dataset.id);
      App.render();
    },
    async 'new-player'() {
      const name = await UI.prompt('Nouveau joueur', '', 'Prénom ou surnom', 'Ajouter');
      if (!name) return;
      const p = Store.players().find(x => x.name.toLowerCase() === name.toLowerCase()) || Store.addPlayer(name);
      const ids = Screens['tournament-new'].draft.playerIds;
      if (!ids.includes(p.id)) ids.push(p.id);
      App.render();
    },
    create() {
      const d = Screens['tournament-new'].draft;
      const t = Tournaments.create({ name: d.name.trim() || 'Tournoi', format: d.format, modeId: d.modeId, settings: d.settings, playerIds: d.playerIds, shuffle: d.shuffle, final: d.final, double: d.double });
      Store.addTournament(t);
      Screens['tournament-new'].draft = null;
      App.go('/tournament/' + t.id, true);
    },
  },
};

Screens.tournament = {
  render(id) {
    const t = Store.tournament(id);
    if (!t) return App.go('/tournaments', true);
    const P = pid => Store.player(pid) || { name: '?', color: '#666' };
    const champ = t.champion ? P(t.champion) : null;
    const matchBox = m => {
      const playable = !m.winner && m.a && m.b;
      const line = (pid, k) => {
        if (!pid) return `<div class="m-p lose">${m.round === 1 || t.format !== 'ko' ? 'exempt' : '…'}</div>`;
        const p = P(pid);
        const cls = m.winner ? (m.winner === pid ? 'win' : 'lose') : '';
        const sc = m.legs && ((t.settings.legs || 1) > 1 || t.settings.sets) ? m.legs[k] : (m.winner === pid && !m.bye ? '✓' : '');
        return `<div class="m-p ${cls}"><span class="dot" style="width:8px;height:8px;border-radius:50%;background:${p.color}"></span>${U.esc(p.name)}<span class="sc">${sc}</span></div>`;
      };
      return `<button class="match ${playable ? 'playable' : ''}" data-a="match" data-id="${m.id}">${line(m.a, 0)}${line(m.b, 1)}</button>`;
    };
    let body = '';
    if (t.format === 'ko') {
      const rounds = [...Array(t.rounds)].map((_, k) => k + 1);
      body = `<div class="bracket">${rounds.map(r => `
        <div class="round"><h3>${Tournaments.roundName(t, r)}</h3>
          ${t.matches.filter(m => m.round === r).sort((a, b) => a.pos - b.pos).map(matchBox).join('')}
        </div>`).join('')}</div>`;
    } else {
      const st = Tournaments.standings(t);
      body = `
        <div class="section-title">Classement</div>
        <table class="table"><thead><tr><th>Joueur</th><th>J</th><th>V</th><th>D</th><th>+/−</th></tr></thead>
        <tbody>${st.map((r, k) => `<tr class="${t.done && r.id === t.champion ? 'me' : ''}"><td>${k + 1}. ${U.esc(P(r.id).name)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.l}</td><td>${r.lf - r.la > 0 ? '+' : ''}${r.lf - r.la}</td></tr>`).join('')}</tbody></table>
        ${[...new Set(t.matches.map(m => m.round))].map(r => `
          <div class="section-title">${Tournaments.roundName(t, r)}</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px">${t.matches.filter(m => m.round === r).map(matchBox).join('')}</div>`).join('')}`;
    }
    const next = t.matches.filter(m => !m.winner && m.a && m.b).length;
    return `
      ${UI.topbar(t.name, { right: `<button class="icon-btn" data-a="menu" aria-label="Options">${UI.ICONS.more}</button>` })}
      <div class="page">
        ${champ ? `<div class="winner"><div class="trophy">🏆</div><h2>${U.esc(champ.name)}</h2><div class="muted">remporte le tournoi</div></div>` : ''}
        <div class="muted small" style="margin:0 4px 12px">${MODES[t.modeId].icon} ${U.esc(MODES[t.modeId].name)} · ${U.esc(MODES[t.modeId].summary(t.settings))} · ${t.format === 'ko' ? 'Élimination directe' : 'Championnat'}${!t.done ? ` · ${next} match${next > 1 ? 's' : ''} à jouer — touche un match encadré pour le lancer` : ''}</div>
        ${body}
      </div>`;
  },
  actions: {
    async match(el, tid) {
      const t = Store.tournament(tid);
      const m = t.matches.find(x => x.id === el.dataset.id);
      if (m.winner) {
        if (m.recordId && Store.match(m.recordId)) App.go('/result/' + m.recordId);
        return;
      }
      if (!m.a || !m.b) return UI.toast('Ce match attend encore ses joueurs');
      const a = Store.player(m.a), b = Store.player(m.b);
      if (Store.db.current && !Store.db.current.over) {
        if (!(await UI.confirm('Abandonner la partie en cours ?', 'Une autre partie n\'est pas terminée.', 'Abandonner', true))) return;
      }
      if (!(await UI.confirm(`${a.name} vs ${b.name}`, `${MODES[t.modeId].name} · ${MODES[t.modeId].summary(t.settings)}`, 'Jouer le match'))) return;
      Screens.order.open({ modeId: t.modeId, settings: t.settings, players: [a, b], meta: { tournamentId: t.id, matchId: m.id } });
    },
    menu(el, tid) {
      UI.modal(`<h2>Tournoi</h2><div class="btn-col">
        <button class="btn block danger" data-m="del">Supprimer le tournoi</button>
        <button class="btn block ghost" data-m="close">Fermer</button></div>`, async (a, b, close) => {
        close();
        if (a === 'del' && await UI.confirm('Supprimer le tournoi ?', 'Le tableau sera supprimé. Les parties jouées restent dans l\'historique.', 'Supprimer', true)) {
          Store.deleteTournament(tid);
          App.go('/tournaments', true);
        }
      });
    },
  },
};
