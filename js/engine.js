// Moteur générique : tours, manches, sets, équipes, validation des volées,
// annulation, statistiques, enregistrement.
const Engine = (() => {
  let undoStack = [];

  const newStats = () => ({
    darts: 0, points: 0, f9p: 0, f9d: 0, s180: 0, s140: 0, s100: 0,
    coA: 0, coH: 0, bestCo: 0, bestLeg: 0, marks: 0, hits: 0, legsWon: 0,
  });
  const SUM_KEYS = ['darts', 'points', 'f9p', 'f9d', 's180', 's140', 's100', 'coA', 'coH', 'marks', 'hits'];
  const mode = st => MODES[st.modeId];
  const TEAM_COLORS = ['#1f5fe0', '#ff5a3c', '#1fbf75', '#9b5cf6'];

  function defaults(modeId) {
    const s = {};
    MODES[modeId].settings.forEach(f => (s[f.key] = f.def));
    return s;
  }

  // Manches / sets à gagner selon le format « Premier à » ou « Meilleur de »
  function toWin(n, s) {
    n = n || 1;
    return s.legsMode === 'best' ? Math.floor(n / 2) + 1 : n;
  }
  function legsToWin(s) { return toWin(s.legs, s); }
  function setsToWin(s) { return s.sets ? toWin(s.sets, s) : 0; }
  function formatLabel(s) {
    const best = s.legsMode === 'best';
    if (s.sets) return best ? `Meilleur de ${s.sets} sets` : `Premier à ${s.sets} sets`;
    if ((s.legs || 1) > 1) return best ? `Meilleur de ${s.legs} manches` : `Premier à ${s.legs} manches`;
    return '';
  }

  const pick = p => ({ id: p.id, name: p.name, color: p.color, bot: !!p.bot, level: p.level || 0 });

  // players : liste de joueurs ; teams (facultatif) : liste d'équipes (listes de joueurs)
  function create(modeId, players, settings, meta, teams) {
    const comp = teams && teams.length
      ? teams.map((ms, k) => ({ id: 'team-' + k, name: ms.map(m => m.name).join(' & '), color: TEAM_COLORS[k % TEAM_COLORS.length], members: ms.map(pick) }))
      : players.map(pick);
    const n = comp.length;
    const st = {
      id: U.uid(),
      modeId,
      settings: Object.assign(defaults(modeId), settings),
      players: comp,
      teams: !!(teams && teams.length),
      mIdx: Array(n).fill(0),
      mstats: {},
      n,
      legs: Array(n).fill(0),
      sets: Array(n).fill(0),
      legNo: 1,
      starter: 0,
      cur: 0,
      round: 1,
      played: Array(n).fill(0),
      legDarts: Array(n).fill(0),
      turn: [],
      turnCount: 0,
      stats: comp.map(newStats),
      g: {},
      ps: [],
      pending: null,
      over: false,
      winner: null,
      startedAt: Date.now(),
      meta: meta || null,
      lastTurn: null,
    };
    if (st.teams) comp.forEach(t => t.members.forEach(m => (st.mstats[m.id] = newStats())));
    undoStack = [];
    mode(st).init(st);
    beginTurn(st);
    return st;
  }

  function restart(st) {
    if (st.teams) return create(st.modeId, null, st.settings, st.meta, st.players.map(t => t.members));
    return create(st.modeId, st.players, st.settings, st.meta);
  }

  // Joueur qui lance (en équipe : le membre dont c'est le tour)
  function thrower(st, i = st.cur) {
    const c = st.players[i];
    if (!st.teams) return c;
    return c.members[st.mIdx[i] % c.members.length];
  }

  function beginTurn(st) {
    st.turn = [];
    st.turnCount = 0;
    st.visitMode = false;
    st.pending = null;
    if (st.teams) st.turnStats0 = Object.assign({}, st.stats[st.cur]);
    const m = mode(st);
    if (m.turnStart) m.turnStart(st);
  }

  function isOut(st, i) {
    const m = mode(st);
    return m.isOut ? m.isOut(st, i) : false;
  }

  function snapshot(st) {
    undoStack.push(JSON.stringify(st));
    if (undoStack.length > 300) undoStack.shift();
  }

  function mergeFlash(a, b) {
    return (b && b.flash) || (a && a.flash) || null;
  }

  const isLegRes = res => res.legWin !== undefined && res.legWin !== false && res.legWin !== null;

  function applyDart(st, d) {
    st.turn.push(d);
    st.turnCount = st.turn.length;
    st.stats[st.cur].darts++;
    st.legDarts[st.cur]++;
    return mode(st).dart(st, d) || {};
  }

  // Une fléchette. confirm = attendre « Envoyer » avant de passer au joueur suivant.
  function dart(st, d, confirm) {
    if (st.over || st.pending) return {};
    snapshot(st);
    const res = applyDart(st, d);
    const ends = isLegRes(res) || res.bust || res.endTurn || st.turn.length >= 3;
    // 3e fléchette saisie : la volée est validée automatiquement (pas besoin d'« Envoyer »)
    if (ends && confirm && st.turn.length < 3) {
      st.pending = { legWin: isLegRes(res) ? res.legWin : null, bust: !!res.bust, endTurn: true };
      return { flash: res.flash || null, pending: true };
    }
    return finish(st, res);
  }

  // « Envoyer » : valide la volée (les fléchettes non saisies comptent comme ratées)
  function send(st) {
    if (st.over) return {};
    snapshot(st);
    if (st.pending) {
      const res = st.pending;
      st.pending = null;
      return finish(st, res);
    }
    let res = {};
    while (st.turn.length < 3) {
      res = applyDart(st, { s: 0, m: 1 });
      if (isLegRes(res) || res.bust || res.endTurn) break;
    }
    return finish(st, res);
  }

  // Le total d'une volée (X01 uniquement). darts = fléchettes utilisées (finish en 1 ou 2)
  function visit(st, total, darts) {
    if (st.over) return {};
    snapshot(st);
    const n = darts || 3;
    st.visitMode = true;
    st.turnCount = n;
    st.turnTotal = total;
    st.stats[st.cur].darts += n;
    st.legDarts[st.cur] += n;
    const res = mode(st).visit(st, total) || {};
    res.endTurn = true;
    return finish(st, res);
  }

  function finish(st, res) {
    const out = { flash: res.flash || null };
    if (isLegRes(res)) {
      const idx = res.legWin === true ? st.cur : res.legWin;
      const r2 = callTurnEnd(st, { legWin: true });
      out.flash = mergeFlash(out, r2);
      return Object.assign(out, winLeg(st, idx));
    }
    if (res.bust || res.endTurn || st.turn.length >= 3) {
      return Object.assign(out, endTurn(st, res, out));
    }
    return out;
  }

  function callTurnEnd(st, info) {
    const m = mode(st);
    const r = m.turnEnd ? m.turnEnd(st, info) || {} : {};
    const who = thrower(st);
    st.lastTurn = { player: st.cur, thrower: who.name, darts: st.turn.slice(), total: st.visitMode ? st.turnTotal : null, bust: !!info.bust };
    if (st.teams) {
      // les statistiques de la volée reviennent au membre qui a lancé
      const ms = st.mstats[who.id], now = st.stats[st.cur], before = st.turnStats0 || newStats();
      SUM_KEYS.forEach(k => (ms[k] += (now[k] || 0) - (before[k] || 0)));
      if (now.bestCo !== before.bestCo) ms.bestCo = Math.max(ms.bestCo, now.bestCo);
      st.mIdx[st.cur]++;
    }
    return r;
  }

  function endTurn(st, res, out) {
    const r2 = callTurnEnd(st, { bust: !!res.bust });
    out.flash = mergeFlash(out, r2);
    if (r2.legWin !== undefined && r2.legWin !== null) return winLeg(st, r2.legWin === true ? st.cur : r2.legWin);
    st.played[st.cur] = st.round;
    // Joueur suivant dans la manche
    for (let k = 1; k <= st.n; k++) {
      const j = (st.cur + k) % st.n;
      if (!isOut(st, j) && st.played[j] < st.round) {
        st.cur = j;
        beginTurn(st);
        return {};
      }
    }
    // Fin de manche
    const m = mode(st);
    const r3 = m.roundEnd ? m.roundEnd(st) || {} : {};
    if (r3.flash) out.flash = r3.flash;
    if (r3.legWin !== undefined && r3.legWin !== null) return winLeg(st, r3.legWin);
    st.round++;
    const order = [...Array(st.n)].map((_, k) => (st.starter + k) % st.n).filter(j => !isOut(st, j));
    if (!order.length) return winLeg(st, ranking(st)[0]);
    st.cur = order[0];
    beginTurn(st);
    return {};
  }

  function winLeg(st, idx) {
    const s = st.settings;
    const need = legsToWin(s);
    st.legs[idx]++;
    st.stats[idx].legsWon++;
    st.lastLegWinner = idx;
    let matchWon = false;
    if (s.sets) {
      if (st.legs[idx] >= need) {
        st.sets[idx]++;
        st.legs = st.legs.map(() => 0);
        if (st.sets[idx] >= setsToWin(s)) matchWon = true;
      }
    } else if (st.legs[idx] >= need) {
      matchWon = true;
    }
    if (matchWon) {
      st.finalRanking = ranking(st);
      st.finalCards = st.players.map((_, i) => cardOf(st, i));
      st.over = true;
      st.winner = idx;
      st.finishedAt = Date.now();
      st.pending = null;
      return { matchEnd: true, winner: idx };
    }
    // Nouvelle manche
    st.legNo++;
    st.starter = (st.starter + 1) % st.n;
    st.cur = st.starter;
    st.round = 1;
    st.played = Array(st.n).fill(0);
    st.legDarts = Array(st.n).fill(0);
    st.g = {};
    mode(st).init(st);
    beginTurn(st);
    return { legEnd: true, winner: idx };
  }

  function canUndo() {
    return undoStack.length > 0;
  }
  function undo() {
    return undoStack.length ? JSON.parse(undoStack.pop()) : null;
  }

  // Classement courant des joueurs (meilleur en premier)
  function ranking(st) {
    const m = mode(st);
    const idx = st.players.map((_, i) => i);
    const k = i => m.key(st, i) * (m.low ? -1 : 1);
    return idx.sort((a, b) => (b === st.winner) - (a === st.winner) || (st.sets[b] - st.sets[a]) || (st.legs[b] - st.legs[a]) || k(b) - k(a));
  }
  // Meilleur joueur unique, ou -1 en cas d'égalité
  function bestPlayer(st) {
    const m = mode(st);
    const k = i => m.key(st, i) * (m.low ? -1 : 1);
    const vals = st.players.map((_, i) => k(i));
    const max = Math.max(...vals);
    const who = vals.map((v, i) => (v === max ? i : -1)).filter(i => i >= 0);
    return who.length === 1 ? who[0] : -1;
  }

  function cardOf(st, i) {
    const c = mode(st).card(st, i);
    return { score: c.score, sub: (c.sub || []).map(x => Array.isArray(x) ? x.join(' ') : x) };
  }

  function legsLabel(st, i) {
    const s = st.settings;
    if (s.sets) return `<span class="legs">S${st.sets[i]} · M${st.legs[i]}</span>`;
    if ((s.legs || 1) > 1) return `<span class="legs">${st.legs[i]} / ${legsToWin(s)}</span>`;
    return '';
  }

  // Transforme une partie terminée en fiche d'historique
  function toRecord(st) {
    const m = mode(st);
    const base = {
      id: st.id,
      date: st.finishedAt || Date.now(),
      duration: (st.finishedAt || Date.now()) - st.startedAt,
      modeId: st.modeId,
      modeName: m.name,
      summary: m.summary(st.settings) + (formatLabel(st.settings) ? ' · ' + formatLabel(st.settings).toLowerCase() : ''),
      settings: st.settings,
      useSets: !!st.settings.sets,
      meta: st.meta,
    };
    if (!st.teams) {
      return Object.assign(base, {
        players: st.players,
        winnerId: st.players[st.winner].id,
        ranking: st.finalRanking.map(i => st.players[i].id),
        legs: st.legs,
        sets: st.sets,
        cards: st.finalCards,
        stats: st.stats,
      });
    }
    // Partie en équipes : les joueurs sont les membres, avec leurs propres statistiques
    const members = [], stats = [], teamOf = [];
    st.players.forEach((t, k) => t.members.forEach(mb => {
      members.push(mb);
      stats.push(st.mstats[mb.id] || newStats());
      teamOf.push(k);
    }));
    const win = st.players[st.winner];
    return Object.assign(base, {
      players: members,
      stats,
      teamOf,
      teams: st.players.map((t, k) => ({ name: t.name, color: t.color, memberIds: t.members.map(x => x.id), legs: st.legs[k], sets: st.sets[k], card: st.finalCards[k] })),
      teamRanking: st.finalRanking,
      winnerTeam: st.winner,
      winnerId: win.members[0].id,
      winnerIds: win.members.map(x => x.id),
      ranking: st.finalRanking.flatMap(k => st.players[k].members.map(x => x.id)),
      legs: members.map((_, j) => st.legs[teamOf[j]]),
      sets: members.map((_, j) => st.sets[teamOf[j]]),
      cards: members.map((_, j) => st.finalCards[teamOf[j]]),
    });
  }

  return {
    create, restart, dart, send, visit, undo, canUndo, ranking, bestPlayer, legsLabel, toRecord, isOut, thrower,
    defaults, newStats, legsToWin, setsToWin, formatLabel, clearUndo: () => (undoStack = []),
  };
})();
