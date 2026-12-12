// Fin de partie / détail d'une partie de l'historique
Screens.result = {
  render(id) {
    const r = Store.match(id);
    if (!r) return App.go('/', true);
    const m = MODES[r.modeId] || { icon: '🎯', name: r.modeName };
    const winner = r.teams ? r.teams[r.winnerTeam] : r.players.find(p => p.id === r.winnerId);
    const isWin = id => (r.winnerIds ? r.winnerIds.includes(id) : id === r.winnerId);
    const solo = r.players.length === 1;
    const fromHistory = App.prev && App.prev.startsWith('/history');
    const order = r.ranking.map(pid => r.players.findIndex(p => p.id === pid));
    const isX01 = r.modeId === 'x01';
    const legsCol = r.useSets || (r.settings.legs || 1) > 1;
    const teamTable = r.teams ? `
        <table class="table">
          <thead><tr><th>Équipe</th>${legsCol ? `<th>${r.useSets ? 'Sets' : 'Manches'}</th>` : ''}<th>Score</th></tr></thead>
          <tbody>${r.teamRanking.map((k, n) => {
            const tm = r.teams[k];
            return `<tr class="${k === r.winnerTeam ? 'me' : ''}"><td>${n + 1}. ${U.esc(tm.name)}</td>${legsCol ? `<td>${r.useSets ? tm.sets : tm.legs}</td>` : ''}<td>${tm.card.score}</td></tr>`;
          }).join('')}</tbody>
        </table>
        <div class="section-title">Joueurs</div>` : '';
    const t = r.meta && r.meta.tournamentId ? Store.tournament(r.meta.tournamentId) : null;
    return `
      ${UI.topbar(fromHistory ? 'Détail de la partie' : 'Résultat')}
      <div class="page">
        <div class="winner-card" style="${UI.pc(winner.color || '#1f5fe0')}">
          <div class="trophy" style="font-size:56px;line-height:1">${solo ? '🎯' : '🏆'}</div>
          <div class="lbl" style="margin-top:8px">${solo ? 'Partie terminée' : r.teams ? 'Victoire de l\'équipe' : 'Victoire'}</div>
          <h2>${U.esc(winner.name)}</h2>
          <div class="meta">${m.icon} ${U.esc(m.name)} · ${U.esc(r.summary)}<br>${U.date(r.date)} · ${Math.max(1, Math.round(r.duration / 60000))} min</div>
        </div>

        ${teamTable}
        <table class="table">
          <thead><tr><th>Joueur</th>${legsCol && !r.teams ? `<th>${r.useSets ? 'Sets' : 'Manches'}</th>` : ''}${r.teams ? '' : '<th>Score</th>'}${isX01 ? '<th>Moy.</th>' : ''}<th>Fl.</th></tr></thead>
          <tbody>${order.map((i, k) => {
            const p = r.players[i], s = r.stats[i], c = r.cards[i];
            return `<tr class="${isWin(p.id) ? 'me' : ''}">
              <td>${k + 1}. ${U.esc(p.name)}${p.bot ? ' 🤖' : ''}</td>
              ${legsCol && !r.teams ? `<td>${r.useSets ? r.sets[i] : r.legs[i]}</td>` : ''}
              ${r.teams ? '' : `<td>${c.score}</td>`}
              ${isX01 ? `<td>${U.avg3(s.points, s.darts)}</td>` : ''}
              <td>${s.darts}</td></tr>`;
          }).join('')}</tbody>
        </table>

        ${isX01 ? `
          <div class="section-title">Statistiques X01</div>
          <table class="table">
            <thead><tr><th></th>${r.players.map(p => `<th>${U.esc(p.name)}</th>`).join('')}</tr></thead>
            <tbody>
              ${[
                ['Moyenne', s => U.avg3(s.points, s.darts)],
                ['9 premières', s => U.avg3(s.f9p, s.f9d)],
                ['Meilleur finish', s => s.bestCo || '–'],
                ['Finish %', s => U.pct(s.coH, s.coA)],
                ['180', s => s.s180],
                ['140+', s => s.s140],
                ['100+', s => s.s100],
              ].map(([l, f]) => `<tr><td>${l}</td>${r.stats.map(s => `<td>${f(s)}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>` : ''}
        ${r.modeId === 'cricket' ? `
          <div class="section-title">Statistiques</div>
          <table class="table"><thead><tr><th></th>${r.players.map(p => `<th>${U.esc(p.name)}</th>`).join('')}</tr></thead>
          <tbody><tr><td>Marques / tour</td>${r.stats.map(s => `<td>${s.darts ? (s.marks / s.darts * 3).toFixed(2) : '–'}</td>`).join('')}</tr></tbody></table>` : ''}

        <div class="spacer"></div>
        ${fromHistory ? `
          <button class="btn block danger" data-a="delete">Supprimer cette partie</button>` : `
          <div class="btn-col" style="display:flex;flex-direction:column;gap:10px">
            ${t ? `<button class="btn block coral big" data-a="tournament">Retour au tournoi</button>` : `<button class="btn block coral big" data-a="rematch">Revanche</button>`}
            <button class="btn block" data-a="home">Accueil</button>
          </div>`}
      </div>`;
  },
  actions: {
    rematch(el, id) {
      const r = Store.match(id);
      // le perdant commence : on fait tourner l'ordre
      const P = id => Store.player(id) || r.players.find(p => p.id === id);
      if (r.teams) {
        const teams = r.teams.map(t => t.memberIds.map(P));
        Store.setCurrent(Engine.create(r.modeId, null, r.settings, null, teams.slice(1).concat([teams[0]])));
      } else {
        const players = r.players.map(p => P(p.id));
        const rotated = players.length > 1 ? players.slice(1).concat(players[0]) : players;
        Store.setCurrent(Engine.create(r.modeId, rotated, r.settings));
      }
      App.go('/game', true);
    },
    home: () => App.go('/', true),
    tournament(el, id) {
      App.go('/tournament/' + Store.match(id).meta.tournamentId, true);
    },
    async delete(el, id) {
      if (await UI.confirm('Supprimer cette partie ?', 'Elle sera retirée de l\'historique et des statistiques. C\'est définitif.', 'Supprimer', true)) {
        Store.deleteMatch(id);
        history.back();
      }
    },
  },
};
