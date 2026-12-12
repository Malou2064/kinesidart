// Adversaire virtuel : choisit une cible selon le mode, puis simule le lancer
// sur une vraie géométrie de cible, avec une dispersion qui dépend du niveau.
const Bot = (() => {
  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  // Rayons officiels (mm)
  const R = { bull: 6.35, outer: 15.9, tIn: 99, tOut: 107, dIn: 162, dOut: 170 };
  // Dispersion (écart-type en mm) par niveau
  const SIGMA = { 1: 52, 2: 38, 3: 28, 4: 20, 5: 14, 6: 9 };
  const LEVELS = { 1: 'Débutant', 2: 'Amateur', 3: 'Bon joueur', 4: 'Confirmé', 5: 'Expert', 6: 'Pro' };

  function make(level) {
    return { id: 'bot-' + level, name: 'Robot ' + LEVELS[level], color: '#5b6b8c', bot: true, level };
  }

  function aimPoint(t) {
    if (t.s === 25) return [0, 0];
    const k = ORDER.indexOf(t.s);
    const ang = (k * 18) * Math.PI / 180; // 0 = haut, sens horaire
    const r = t.m === 3 ? (R.tIn + R.tOut) / 2 : t.m === 2 ? (R.dIn + R.dOut) / 2 : 135;
    return [Math.sin(ang) * r, -Math.cos(ang) * r];
  }

  function gauss() {
    let u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function hitAt(x, y) {
    const r = Math.hypot(x, y);
    if (r <= R.bull) return { s: 25, m: 2 };
    if (r <= R.outer) return { s: 25, m: 1 };
    if (r > R.dOut) return { s: 0, m: 1 };
    let ang = Math.atan2(x, -y) * 180 / Math.PI;
    if (ang < 0) ang += 360;
    const s = ORDER[Math.floor(((ang + 9) % 360) / 18)];
    const m = r >= R.dIn ? 2 : (r >= R.tIn && r <= R.tOut) ? 3 : 1;
    return { s, m };
  }

  function throwAt(target, level) {
    const sg = SIGMA[level] || 28;
    const [x, y] = aimPoint(target);
    return hitAt(x + gauss() * sg, y + gauss() * sg);
  }

  // ---- Choix de la cible selon le mode ----
  const T20 = { s: 20, m: 3 };
  function aimX01(st) {
    const p = st.ps[st.cur];
    if (!p.opened) return { s: 20, m: 2 };
    const left = 3 - st.turn.length;
    if (p.rest <= 170) {
      const route = Checkout.suggest(p.rest, left, st.settings.out);
      if (route) return route[0];
      // pas de finish possible avec les fléchettes restantes : préparer un bon double
      for (const d of [32, 40, 16, 24, 36]) {
        const x = p.rest - d;
        if (x >= 1 && x <= 20) return { s: x, m: 1 };
        if (x > 20 && x <= 60 && x % 3 === 0) return { s: x / 3, m: 3 };
      }
      if (p.rest <= 60) return { s: Math.min(20, p.rest - 2) || 1, m: 1 };
    }
    return T20;
  }
  function aimCricket(st) {
    const M = MODES.cricket, me = st.cur, v = st.settings.variant;
    const open = st.g.targets.filter(t => !M.closedBy(st, me, t));
    const others = st.players.map((_, j) => j).filter(j => j !== me);
    const myPts = st.ps[me].pts, best = Math.max(...others.map(j => st.ps[j].pts), 0);
    // en retard aux points (classique) : marquer sur un numéro fermé chez moi et ouvert chez un adversaire
    if (v === 'standard' && myPts < best) {
      const score = st.g.targets.find(t => M.closedBy(st, me, t) && others.some(j => !M.closedBy(st, j, t)));
      if (score) return score === 25 ? { s: 25, m: 2 } : { s: score, m: 3 };
    }
    const t = open[0] || st.g.targets[0];
    return t === 25 ? { s: 25, m: 2 } : { s: t, m: 3 };
  }
  function aimGotcha(st) {
    const rest = st.settings.target - st.ps[st.cur].pts;
    if (rest >= 60) return T20;
    if (rest <= 20) return { s: rest, m: 1 };
    if (rest % 3 === 0) return { s: rest / 3, m: 3 };
    if (rest % 2 === 0 && rest <= 40) return { s: rest / 2, m: 2 };
    return { s: Math.min(20, rest - 1), m: 1 };
  }

  const AIM = {
    x01: aimX01,
    cricket: aimCricket,
    atc(st) {
      const t = MODES.atc.target(st, st.cur), z = st.settings.zone;
      if (t === 25) return { s: 25, m: 2 };
      return { s: t, m: z === 'double' ? 2 : z === 'triple' ? 3 : 1 };
    },
    killer(st) {
      const p = st.ps[st.cur], m = st.settings.zone === 'double' ? 2 : 3;
      if (!p.killer) return { s: p.num, m: st.settings.zone === 'double' ? 2 : 1 };
      const prey = st.ps.map((q, j) => ({ q, j })).filter(o => o.j !== st.cur && !o.q.out).sort((a, b) => a.q.lives - b.q.lives)[0];
      return prey ? { s: prey.q.num, m } : T20;
    },
    shanghai: st => ({ s: cycTarget(st.round), m: 3 }),
    highscore: () => T20,
    halveit(st) {
      const t = MODES.halveit.cur(st), hit = st.ps[st.cur].hit;
      if (t === 'D') return { s: 20, m: 2 };
      if (t === 'T') return T20;
      if (t === 'B') return { s: 25, m: 2 };
      return { s: +t, m: hit ? 3 : 1 };
    },
    baseball: st => ({ s: cycTarget(st.round), m: 3 }),
    golf: st => ({ s: cycTarget(st.round), m: 2 }),
    gotcha: aimGotcha,
    bobs27: st => ({ s: MODES.bobs27.tgt(st), m: 2 }),
    checkout(st) {
      const route = Checkout.suggest(st.ps[st.cur].rest, 3 - st.turn.length, 'double');
      return route ? route[0] : { s: 1, m: 1 };
    },
  };

  function nextDart(st, level) {
    const aim = (AIM[st.modeId] || (() => T20))(st);
    return throwAt(aim, level);
  }

  return { make, nextDart, throwAt, LEVELS };
})();
