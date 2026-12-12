// Calcul des statistiques à partir de l'historique des parties
const Stats = {
  forPlayer(id) {
    const r = {
      played: 0, wins: 0, byMode: {}, form: [], opponents: {},
      x01: Object.assign(Engine.newStats(), { games: 0 }),
      cricket: { games: 0, marks: 0, darts: 0 },
    };
    for (const m of Store.db.matches) {
      const i = m.players.findIndex(p => p.id === id);
      if (i === -1) continue;
      const won = m.winnerIds ? m.winnerIds.includes(id) : m.winnerId === id;
      const multi = m.players.length > 1;
      if (multi) {
        r.played++;
        if (won) r.wins++;
        if (r.form.length < 10) r.form.push(won);
        m.players.forEach((o, j) => {
          if (o.id === id) return;
          if (m.teamOf && m.teamOf[j] === m.teamOf[i]) return; // coéquipier
          const h = r.opponents[o.id] || (r.opponents[o.id] = { w: 0, l: 0, name: o.name });
          // un-contre-un : victoire/défaite ; à plusieurs : mieux classé que l'autre
          const rk = m.ranking || [];
          if (rk.indexOf(id) < rk.indexOf(o.id)) h.w++; else h.l++;
        });
      }
      const bm = r.byMode[m.modeId] || (r.byMode[m.modeId] = { played: 0, wins: 0 });
      bm.played++;
      if (won && multi) bm.wins++;
      const s = m.stats[i];
      if (m.modeId === 'x01') {
        const X = r.x01;
        X.games++;
        ['darts', 'points', 'f9p', 'f9d', 's180', 's140', 's100', 'coA', 'coH', 'legsWon'].forEach(k => (X[k] += s[k] || 0));
        X.bestCo = Math.max(X.bestCo, s.bestCo || 0);
        if (s.bestLeg) X.bestLeg = X.bestLeg ? Math.min(X.bestLeg, s.bestLeg) : s.bestLeg;
      }
      if (m.modeId === 'cricket') {
        r.cricket.games++;
        r.cricket.marks += s.marks;
        r.cricket.darts += s.darts;
      }
    }
    return r;
  },

  leaderboard() {
    return Store.players()
      .map(p => Object.assign({ player: p }, this.forPlayer(p.id)))
      .filter(r => r.played > 0)
      .sort((a, b) => b.wins - a.wins || (b.wins / b.played) - (a.wins / a.played) || b.played - a.played);
  },
};
