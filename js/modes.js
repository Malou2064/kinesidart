// Définition des modes de jeu.
//
// Chaque mode décrit ses réglages (simples + avancés) et ses règles :
//   init(st)            prépare une manche (st.ps = données par joueur, st.g = données communes)
//   turnStart(st)       début de tour du joueur st.cur
//   dart(st, d)         une fléchette lancée -> { bust, endTurn, legWin, flash }
//   turnEnd(st, info)   fin de tour (info.legWin / info.bust)
//   roundEnd(st)        tous les joueurs ont joué la manche courante
//   key(st, i)          valeur de classement (plus grand = mieux, sauf si low: true)
//   card(st, i)         affichage du joueur { score, sub[], tag }
//   hint(st)            aide affichée pendant le tour
//   targets(st)         secteurs à mettre en avant sur le pavé
//   isOut(st, i)        joueur éliminé

const LEGS_MODE_SETTING = { key: 'legsMode', label: 'Format du match', type: 'seg', def: 'first', adv: true, options: [['first', 'Premier à'], ['best', 'Meilleur de']] };
const LEGS_SETTING = { key: 'legs', label: 'Manches', type: 'stepper', min: 1, max: 11, def: 1, adv: true, hint: '« Premier à 3 » : il faut gagner 3 manches. « Meilleur de 5 » : il faut en gagner 3 sur 5.' };

// Fin de partie après un nombre de tours : meilleur joueur, ou tour supplémentaire en cas d'égalité
function endAfterRounds(st, total) {
  if (st.round < total) return null;
  const best = Engine.bestPlayer(st);
  if (best === -1) return { flash: { text: 'Égalité ! Tour bonus', kind: 'good' } };
  return { legWin: best };
}
function cycTarget(round) {
  return ((round - 1) % 20) + 1;
}
function turnHitsOn(st, pred) {
  return st.turn.filter(pred).length;
}

const MODES = {};
function defineMode(m) {
  MODES[m.id] = m;
}

/* ------------------------------------------------------------------ */
/* X01 (301 / 501 / 701 ...)                                          */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'x01',
  name: 'X01',
  icon: '🎯',
  cat: 'classic',
  desc: '501, 301… le grand classique',
  rules: 'Chaque joueur part du score choisi et doit descendre exactement à 0. En « double out », la dernière fléchette doit être un double (ou le bull). Si on passe sous 0 (ou à 1 en double out), la volée est annulée : c\'est un bust.',
  min: 1, max: 8,
  input: 'x01',
  settings: [
    { key: 'start', label: 'Score de départ', type: 'seg', def: 501, options: [[301, '301'], [501, '501'], [701, '701'], [901, '901']] },
    { key: 'out', label: 'Sortie', type: 'seg', def: 'double', options: [['double', 'Double out'], ['single', 'Simple'], ['master', 'Master out']], hint: 'Master out : double ou triple pour finir.' },
    { key: 'legsMode', label: 'Format du match', type: 'seg', def: 'first', options: [['first', 'Premier à'], ['best', 'Meilleur de']] },
    { key: 'legs', label: 'Manches', type: 'stepper', min: 1, max: 11, def: 1 },
    { key: 'in', label: 'Entrée', type: 'seg', def: 'single', adv: true, options: [['single', 'Simple'], ['double', 'Double in'], ['master', 'Master in']], hint: 'Double in : il faut toucher un double pour commencer à marquer.' },
    { key: 'sets', label: 'Sets gagnants', type: 'stepper', min: 0, max: 7, def: 0, adv: true, hint: '0 = pas de sets. Sinon, les manches ci-dessus deviennent les manches par set.' },
    { key: 'custom', label: 'Score personnalisé', type: 'stepper', min: 0, max: 1001, step: 50, def: 0, adv: true, hint: '0 = utiliser le score de départ ci-dessus.' },
  ],
  summary(s) {
    const start = s.custom || s.start;
    return `${start} · ${{ double: 'double out', single: 'simple out', master: 'master out' }[s.out]}` + (s.in !== 'single' ? ` · ${s.in} in` : '');
  },
  startScore(st) {
    return st.settings.custom || st.settings.start;
  },
  init(st) {
    const start = this.startScore(st);
    st.ps = st.players.map(() => ({ rest: start, opened: st.settings.in === 'single', turnStart: start, visits: [], last: null }));
  },
  turnStart(st) {
    const p = st.ps[st.cur];
    p.turnStart = p.rest;
    p.openedAtStart = p.opened;
  },
  canFinishWith(st, d) {
    const out = st.settings.out;
    if (out === 'double') return d.m === 2;
    if (out === 'master') return d.m >= 2;
    return true;
  },
  isFinishable(st, rest) {
    // une seule fléchette suffit (pour compter les tentatives de finish)
    const out = st.settings.out;
    if (out === 'double') return rest === 50 || (rest <= 40 && rest % 2 === 0 && rest > 0);
    return Checkout.suggest(rest, 1, out) !== null;
  },
  dart(st, d) {
    const p = st.ps[st.cur], S = st.stats[st.cur];
    let val = U.dartValue(d);
    if (!p.opened) {
      const ok = st.settings.in === 'double' ? d.m === 2 : d.m >= 2;
      if (!ok) return {};
      p.opened = true;
    }
    if (this.isFinishable(st, p.rest)) S.coA++;
    const nr = p.rest - val;
    const minRest = st.settings.out === 'single' ? 0 : 2;
    if (nr < 0 || (nr > 0 && nr < minRest) || (nr === 0 && !this.canFinishWith(st, d))) {
      p.rest = p.turnStart;
      p.opened = p.openedAtStart;
      return { bust: true, flash: { text: 'BUST', kind: 'bust' } };
    }
    p.rest = nr;
    if (nr === 0) return { legWin: true };
    return {};
  },
  // Saisie du total d'une volée (pavé numérique)
  visit(st, total) {
    const p = st.ps[st.cur];
    if (!p.opened) {
      if (total > 0) p.opened = true; else return {};
    }
    const nr = p.rest - total;
    const minRest = st.settings.out === 'single' ? 0 : 2;
    if (nr < 0 || (nr > 0 && nr < minRest)) {
      p.rest = p.turnStart;
      p.opened = p.openedAtStart;
      return { bust: true, flash: { text: 'BUST', kind: 'bust' } };
    }
    p.rest = nr;
    if (nr === 0) return { legWin: true };
    return {};
  },
  turnEnd(st, info) {
    const i = st.cur, p = st.ps[i], S = st.stats[i];
    const scored = info.bust ? 0 : p.turnStart - p.rest;
    p.visits.push(info.bust ? 'X' : scored);
    p.last = info.bust ? 'Bust' : scored;
    S.points += scored;
    if (p.visits.length <= 3) {
      S.f9p += scored;
      S.f9d += st.turnCount;
    }
    if (scored === 180) S.s180++;
    else if (scored >= 140) S.s140++;
    else if (scored >= 100) S.s100++;
    // En saisie par volée, une « tentative » = une volée commencée sur un score finissable
    if (st.visitMode && p.turnStart <= 170 && Checkout.suggest(p.turnStart, 3, st.settings.out)) S.coA++;
    if (info.legWin) {
      S.coH++;
      S.bestCo = Math.max(S.bestCo || 0, scored);
      const legDarts = st.legDarts[i];
      S.bestLeg = S.bestLeg ? Math.min(S.bestLeg, legDarts) : legDarts;
      if (scored >= 100) return { flash: { text: scored + ' !', kind: 'good' } };
    } else if (scored === 180) {
      return { flash: { text: '180 !', kind: 'good' } };
    }
  },
  key(st, i) {
    return -st.ps[i].rest;
  },
  card(st, i) {
    const p = st.ps[i], S = st.stats[i];
    const sub = [
      ['Moyenne', U.avg3(S.points, S.darts)],
      ['Score précédent', p.last ?? '–'],
      ['Fléchettes', st.legDarts[i]],
    ];
    return { score: p.rest, sub, tag: !p.opened ? '<span class="badge dark">fermé</span>' : '' };
  },
  hint(st) {
    const p = st.ps[st.cur];
    const left = 3 - st.turn.length;
    if (!p.opened) return `Il faut un <b>${st.settings.in === 'double' ? 'double' : 'double ou triple'}</b> pour ouvrir`;
    if (p.rest <= 170) {
      const route = Checkout.suggest(p.rest, left, st.settings.out);
      if (route) return `Finish : <b>${Checkout.label(route)}</b>`;
    }
    return '';
  },
  targets() { return []; },
});

/* ------------------------------------------------------------------ */
/* Cricket                                                            */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'cricket',
  name: 'Cricket',
  icon: '🏏',
  cat: 'classic',
  desc: 'Fermer 15 à 20 et le bull',
  rules: 'Il faut toucher 3 fois chaque numéro (15 à 20 et bull) pour le « fermer ». Un double compte 2 marques, un triple 3. Une fois un numéro fermé, les touches suivantes marquent des points tant qu\'un adversaire ne l\'a pas fermé. Le premier qui ferme tout avec au moins autant de points que les autres gagne.\nCut-throat : les points sont donnés aux adversaires, le plus petit score gagne.',
  min: 1, max: 6,
  input: 'dart',
  settings: [
    { key: 'variant', label: 'Variante', type: 'seg', def: 'standard', options: [['standard', 'Classique'], ['cutthroat', 'Cut-throat'], ['noscore', 'Sans points']] },
    { key: 'numbers', label: 'Numéros', type: 'seg', def: 'classic', adv: true, options: [['classic', '15 à 20'], ['random', 'Aléatoires']], hint: 'Aléatoires : 6 numéros tirés au sort + bull.' },
    { key: 'maxRounds', label: 'Nombre de tours max', type: 'seg', def: 0, adv: true, options: [[0, 'Illimité'], [15, '15'], [20, '20'], [25, '25']] },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) {
    return { standard: 'Classique', cutthroat: 'Cut-throat', noscore: 'Sans points' }[s.variant] + (s.numbers === 'random' ? ' · numéros aléatoires' : '');
  },
  init(st) {
    let nums = [20, 19, 18, 17, 16, 15];
    if (st.settings.numbers === 'random') {
      nums = U.shuffle([...Array(20)].map((_, i) => i + 1)).slice(0, 6).sort((a, b) => b - a);
    }
    st.g.targets = [...nums, 25];
    st.ps = st.players.map(() => ({ marks: Object.fromEntries(st.g.targets.map(t => [t, 0])), pts: 0 }));
  },
  closedBy(st, i, t) {
    return st.ps[i].marks[t] >= 3;
  },
  allClosed(st, i) {
    return st.g.targets.every(t => st.ps[i].marks[t] >= 3);
  },
  dart(st, d) {
    const i = st.cur, p = st.ps[i], v = st.settings.variant;
    if (!st.g.targets.includes(d.s)) return {};
    st.stats[i].marks += d.m;
    let extra = 0;
    for (let k = 0; k < d.m; k++) {
      if (p.marks[d.s] < 3) p.marks[d.s]++;
      else extra++;
    }
    if (extra && v !== 'noscore') {
      const open = st.players.map((_, j) => j).filter(j => j !== i && !this.closedBy(st, j, d.s));
      if (v === 'standard' && open.length) p.pts += d.s * extra;
      if (v === 'cutthroat') open.forEach(j => (st.ps[j].pts += d.s * extra));
    }
    if (this.allClosed(st, i)) {
      const others = st.ps.filter((_, j) => j !== i).map(q => q.pts);
      if (!others.length || v === 'noscore') return { legWin: true };
      if (v === 'standard' && p.pts >= Math.max(...others)) return { legWin: true };
      if (v === 'cutthroat' && p.pts <= Math.min(...others)) return { legWin: true };
    }
    return {};
  },
  roundEnd(st) {
    if (st.settings.maxRounds) return endAfterRounds(st, st.settings.maxRounds);
  },
  key(st, i) {
    const p = st.ps[i];
    const marks = Object.values(p.marks).reduce((a, b) => a + b, 0);
    if (st.settings.variant === 'cutthroat') return -p.pts * 100 + marks;
    return p.pts * 100 + marks;
  },
  board(st) {
    const mark = n => n >= 3 ? '<span class="mk c3">Ⓧ</span>' : n === 2 ? '<span class="mk">✕</span>' : n === 1 ? '<span class="mk">∕</span>' : '';
    const head = st.players.map((pl, i) => `<th class="${i === st.cur && !st.over ? 'active' : ''}" style="${UI.pc(pl.color)}">${U.esc(pl.name)}${st.settings.variant !== 'noscore' ? `<span class="pts">${st.ps[i].pts}</span>` : ''}${Engine.legsLabel(st, i)}</th>`);
    const half = Math.ceil(st.n / 2);
    const rows = st.g.targets.map(t => {
      const allC = st.players.every((_, i) => this.closedBy(st, i, t));
      const cells = st.players.map((_, i) => `<td>${mark(st.ps[i].marks[t])}</td>`);
      const num = `<td class="num ${allC ? 'closed' : ''}">${t === 25 ? 'B' : t}</td>`;
      if (st.n === 2) return `<tr>${cells[0]}${num}${cells[1]}</tr>`;
      return `<tr>${num}${cells.join('')}</tr>`;
    });
    const thead = st.n === 2 ? `<tr>${head[0]}<th class="blank"></th>${head[1]}</tr>` : `<tr><th class="blank"></th>${head.join('')}</tr>`;
    return `<table class="cricket"><thead>${thead}</thead><tbody>${rows.join('')}</tbody></table>`;
  },
  card(st, i) {
    return { score: st.ps[i].pts, sub: [] };
  },
  hint(st) {
    const S = st.stats[st.cur];
    return `Marques par tour : <b>${S.darts ? (S.marks / S.darts * 3).toFixed(2) : '–'}</b>` + (st.settings.maxRounds ? ` · Tour ${st.round}/${st.settings.maxRounds}` : ` · Tour ${st.round}`);
  },
  targets(st) {
    return st.g.targets.filter(t => !this.closedBy(st, st.cur, t) || st.settings.variant !== 'noscore');
  },
});

/* ------------------------------------------------------------------ */
/* Tour de l'horloge                                                  */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'atc',
  name: 'Tour de l\'horloge',
  icon: '🕐',
  cat: 'fun',
  desc: 'Toucher 1, 2, 3… jusqu\'à 20',
  rules: 'Chaque joueur doit toucher les numéros dans l\'ordre, de 1 à 20. Le premier qui termine le tour du cadran gagne.',
  min: 1, max: 8,
  input: 'dart',
  settings: [
    { key: 'zone', label: 'Zone à toucher', type: 'seg', def: 'any', options: [['any', 'Tout le secteur'], ['double', 'Doubles'], ['triple', 'Triples']] },
    { key: 'skip', label: 'Double/triple fait avancer de 2/3', type: 'switch', def: false, adv: true, hint: 'Uniquement avec « Tout le secteur ».' },
    { key: 'bull', label: 'Finir par le bull', type: 'switch', def: false, adv: true },
    { key: 'reverse', label: 'Sens inverse (20 → 1)', type: 'switch', def: false, adv: true },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) {
    return { any: 'Tout le secteur', double: 'Doubles', triple: 'Triples' }[s.zone] + (s.bull ? ' · + bull' : '') + (s.reverse ? ' · 20→1' : '');
  },
  seq(st) {
    const a = [...Array(20)].map((_, i) => i + 1);
    if (st.settings.reverse) a.reverse();
    if (st.settings.bull) a.push(25);
    return a;
  },
  init(st) {
    st.g.seq = this.seq(st);
    st.ps = st.players.map(() => ({ idx: 0 }));
  },
  target(st, i) {
    return st.g.seq[st.ps[i].idx];
  },
  dart(st, d) {
    const p = st.ps[st.cur], t = this.target(st, st.cur), z = st.settings.zone;
    if (d.s !== t) return {};
    if (t !== 25 && z !== 'any' && d.m !== (z === 'double' ? 2 : 3)) return {};
    st.stats[st.cur].hits++;
    p.idx += (t !== 25 && z === 'any' && st.settings.skip) ? d.m : 1;
    // ne pas sauter le bull final
    if (st.settings.bull && t !== 25) p.idx = Math.min(p.idx, st.g.seq.length - 1);
    if (p.idx >= st.g.seq.length) return { legWin: true };
    return {};
  },
  key(st, i) {
    return st.ps[i].idx;
  },
  card(st, i) {
    const t = this.target(st, i);
    return { score: t === undefined ? '✓' : (t === 25 ? 'Bull' : t), sub: [`${st.ps[i].idx}/${st.g.seq.length}`, `Fl. ${st.legDarts[i]}`] };
  },
  hint(st) {
    const t = this.target(st, st.cur), z = st.settings.zone;
    return `Cible : <b>${t === 25 ? 'Bull' : (z === 'double' ? 'D' : z === 'triple' ? 'T' : '') + t}</b>`;
  },
  targets(st) {
    return [this.target(st, st.cur)];
  },
});

/* ------------------------------------------------------------------ */
/* Killer                                                             */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'killer',
  name: 'Killer',
  icon: '🔪',
  cat: 'fun',
  desc: 'Chacun son numéro, le dernier survivant gagne',
  rules: 'Chaque joueur reçoit un numéro. Il doit d\'abord toucher le double de son numéro pour devenir « killer ». Ensuite, chaque touche sur le double d\'un adversaire lui retire une vie. Le dernier joueur en vie gagne.',
  min: 2, max: 10,
  input: 'dart',
  settings: [
    { key: 'lives', label: 'Vies', type: 'seg', def: 3, options: [[3, '3'], [4, '4'], [5, '5']] },
    { key: 'zone', label: 'Zone valable', type: 'seg', def: 'double', adv: true, options: [['double', 'Doubles'], ['any', 'Tout le secteur']], hint: 'Tout le secteur : simple = 1, double = 2, triple = 3.' },
    { key: 'toKiller', label: 'Touches pour devenir killer', type: 'stepper', min: 1, max: 3, def: 1, adv: true },
    { key: 'selfHit', label: 'Se toucher soi-même fait perdre une vie', type: 'switch', def: true, adv: true, hint: 'Une fois killer.' },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) {
    return `${s.lives} vies · ${s.zone === 'double' ? 'doubles' : 'tout le secteur'}`;
  },
  init(st) {
    const nums = U.shuffle([...Array(20)].map((_, i) => i + 1)).slice(0, st.n);
    st.ps = st.players.map((_, i) => ({ num: nums[i], lives: st.settings.lives, killer: false, charge: 0, out: false }));
  },
  isOut(st, i) {
    return st.ps[i].out;
  },
  dart(st, d) {
    const i = st.cur, p = st.ps[i], s = st.settings;
    if (d.s === 0 || d.s === 25) return {};
    if (s.zone === 'double' && d.m !== 2) return {};
    const count = s.zone === 'any' ? d.m : 1;
    const j = st.ps.findIndex(q => q.num === d.s && !q.out);
    if (j === -1) return {};
    let flash = null;
    if (j === i) {
      if (!p.killer) {
        p.charge += count;
        if (p.charge >= s.toKiller) {
          p.killer = true;
          flash = { text: 'KILLER !', kind: 'good' };
        }
      } else if (s.selfHit) {
        p.lives -= count;
        if (p.lives <= 0) {
          p.lives = 0;
          p.out = true;
          flash = { text: 'Suicide !', kind: 'bust' };
        }
      }
    } else if (p.killer) {
      const q = st.ps[j];
      q.lives -= count;
      st.stats[i].hits += count;
      if (q.lives <= 0) {
        q.lives = 0;
        q.out = true;
        flash = { text: `${st.players[j].name} éliminé`, kind: 'bust' };
      }
    }
    const alive = st.ps.map((q, k) => k).filter(k => !st.ps[k].out);
    if (alive.length === 1) return { legWin: alive[0], flash };
    if (p.out) return { endTurn: true, flash };
    return { flash };
  },
  key(st, i) {
    const p = st.ps[i];
    return (p.out ? -100 : 0) + p.lives * 10 + (p.killer ? 1 : 0);
  },
  card(st, i) {
    const p = st.ps[i];
    return {
      score: p.num,
      sub: [`${'❤️'.repeat(p.lives)}${'🖤'.repeat(Math.max(0, st.settings.lives - p.lives))}`],
      tag: p.out ? '<span class="badge dark">éliminé</span>' : p.killer ? '<span class="badge dark">🔪 KILLER</span>' : (st.settings.toKiller > 1 ? `<span class="badge dark">${p.charge}/${st.settings.toKiller}</span>` : ''),
    };
  },
  hint(st) {
    const p = st.ps[st.cur];
    const z = st.settings.zone === 'double' ? 'D' : '';
    if (!p.killer) return `Touche ton numéro : <b>${z}${p.num}</b> pour devenir killer`;
    const vict = st.ps.map((q, j) => ({ q, j })).filter(o => o.j !== st.cur && !o.q.out).map(o => z + o.q.num);
    return `Vise : <b>${vict.join(' · ')}</b>`;
  },
  targets(st) {
    const p = st.ps[st.cur];
    if (!p.killer) return [p.num];
    return st.ps.filter((q, j) => j !== st.cur && !q.out).map(q => q.num);
  },
});

/* ------------------------------------------------------------------ */
/* Shanghai                                                           */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'shanghai',
  name: 'Shanghai',
  icon: '🐉',
  cat: 'fun',
  desc: 'Un numéro par tour, simple-double-triple gagne',
  rules: 'Au tour 1 on vise le 1, au tour 2 le 2, etc. Seules les touches sur le numéro du tour comptent (simple, double ou triple). Celui qui réussit un « Shanghai » (simple + double + triple du numéro dans le même tour) gagne immédiatement. Sinon, le meilleur score à la fin gagne.',
  min: 1, max: 8,
  input: 'dart',
  settings: [
    { key: 'rounds', label: 'Nombre de tours', type: 'seg', def: 7, options: [[7, '7'], [10, '10'], [20, '20']] },
    { key: 'instant', label: 'Victoire immédiate sur Shanghai', type: 'switch', def: true, adv: true },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) {
    return `${s.rounds} tours`;
  },
  init(st) {
    st.ps = st.players.map(() => ({ pts: 0 }));
  },
  dart(st, d) {
    const t = cycTarget(st.round);
    if (d.s !== t) return {};
    st.ps[st.cur].pts += U.dartValue(d);
    st.stats[st.cur].hits++;
    const ms = new Set(st.turn.filter(x => x.s === t).map(x => x.m));
    if (st.settings.instant && ms.has(1) && ms.has(2) && ms.has(3)) return { legWin: true, flash: { text: 'SHANGHAI !', kind: 'good' } };
    return {};
  },
  roundEnd(st) {
    return endAfterRounds(st, st.settings.rounds);
  },
  key(st, i) { return st.ps[i].pts; },
  card(st, i) { return { score: st.ps[i].pts, sub: [] }; },
  hint(st) {
    return `Tour ${st.round}/${st.settings.rounds} · Cible : <b>${cycTarget(st.round)}</b>`;
  },
  targets(st) { return [cycTarget(st.round)]; },
});

/* ------------------------------------------------------------------ */
/* Meilleur score (High score)                                        */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'highscore',
  name: 'Meilleur score',
  icon: '📈',
  cat: 'fun',
  desc: 'Le plus de points en X tours',
  rules: 'Chaque joueur additionne ses points pendant un nombre de tours fixé. Le plus gros total gagne. En cas d\'égalité, on joue un tour de plus.',
  min: 1, max: 10,
  input: 'dart',
  settings: [
    { key: 'rounds', label: 'Nombre de tours', type: 'seg', def: 7, options: [[3, '3'], [5, '5'], [7, '7'], [10, '10']] },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) { return `${s.rounds} tours`; },
  init(st) {
    st.ps = st.players.map(() => ({ pts: 0 }));
  },
  dart(st, d) {
    st.ps[st.cur].pts += U.dartValue(d);
    st.stats[st.cur].points += U.dartValue(d);
    return {};
  },
  roundEnd(st) { return endAfterRounds(st, st.settings.rounds); },
  key(st, i) { return st.ps[i].pts; },
  card(st, i) {
    const S = st.stats[i];
    return { score: st.ps[i].pts, sub: [['Moyenne', U.avg3(S.points, S.darts)]] };
  },
  hint(st) { return `Tour <b>${st.round}</b>/${st.settings.rounds}`; },
  targets() { return []; },
});

/* ------------------------------------------------------------------ */
/* Halve-It (Moitié)                                                  */
/* ------------------------------------------------------------------ */
const HALVE_CLASSIC = ['20', '16', 'D', '17', 'T', '18', 'B', '19', '15'];
defineMode({
  id: 'halveit',
  name: 'Halve-It',
  icon: '✂️',
  cat: 'fun',
  desc: 'Rate ta cible et ton score est divisé par deux',
  rules: 'Chaque tour a une cible (un numéro, « D » = n\'importe quel double, « T » = n\'importe quel triple, « B » = bull). On marque les points des fléchettes qui touchent la cible. Si aucune fléchette ne la touche, le score total est divisé par deux !',
  min: 1, max: 8,
  input: 'dart',
  settings: [
    { key: 'list', label: 'Cibles', type: 'seg', def: 'classic', options: [['classic', 'Classique'], ['random', 'Aléatoire']] },
    { key: 'startPts', label: 'Points de départ', type: 'seg', def: 0, adv: true, options: [[0, '0'], [40, '40'], [100, '100']] },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) { return s.list === 'classic' ? 'Cibles classiques' : 'Cibles aléatoires'; },
  init(st) {
    let list = HALVE_CLASSIC.slice();
    if (st.settings.list === 'random') {
      const nums = U.shuffle([...Array(20)].map((_, i) => String(i + 1))).slice(0, 6);
      list = U.shuffle([...nums, 'D', 'T']).concat('B');
    }
    st.g.list = list;
    st.ps = st.players.map(() => ({ pts: st.settings.startPts || 0, hit: false, halved: 0 }));
  },
  cur(st) {
    return st.g.list[(st.round - 1) % st.g.list.length];
  },
  matches(t, d) {
    if (d.s === 0) return false;
    if (t === 'D') return d.m === 2;
    if (t === 'T') return d.m === 3;
    if (t === 'B') return d.s === 25;
    return d.s === +t;
  },
  turnStart(st) {
    st.ps[st.cur].hit = false;
  },
  dart(st, d) {
    if (!this.matches(this.cur(st), d)) return {};
    const p = st.ps[st.cur];
    p.pts += U.dartValue(d);
    p.hit = true;
    st.stats[st.cur].hits++;
    return {};
  },
  turnEnd(st, info) {
    const p = st.ps[st.cur];
    if (!p.hit && !info.legWin) {
      p.pts = Math.floor(p.pts / 2);
      p.halved++;
      return { flash: { text: '÷ 2', kind: 'bust' } };
    }
  },
  roundEnd(st) { return endAfterRounds(st, st.g.list.length); },
  key(st, i) { return st.ps[i].pts; },
  card(st, i) { return { score: st.ps[i].pts, sub: [`Divisé ${st.ps[i].halved}×`] }; },
  label(t) {
    return { D: 'un double', T: 'un triple', B: 'le bull' }[t] || t;
  },
  hint(st) {
    const list = st.g.list.map((t, k) => k === (st.round - 1) % st.g.list.length ? `<b>${t}</b>` : t).join(' ');
    return `Cible : <b>${this.label(this.cur(st))}</b> <span class="muted small">· ${list}</span>`;
  },
  targets(st) {
    const t = this.cur(st);
    if (t === 'B') return [25];
    if (t === 'D' || t === 'T') return [];
    return [+t];
  },
});

/* ------------------------------------------------------------------ */
/* Baseball                                                           */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'baseball',
  name: 'Baseball',
  icon: '⚾',
  cat: 'fun',
  desc: '9 manches, le numéro de la manche rapporte des points',
  rules: 'À la manche 1 on vise le 1, à la manche 2 le 2, etc. Un simple rapporte 1 point (run), un double 2, un triple 3. Le plus grand nombre de runs après les manches gagne ; en cas d\'égalité, manche supplémentaire.',
  min: 1, max: 8,
  input: 'dart',
  settings: [
    { key: 'innings', label: 'Manches', type: 'seg', def: 9, options: [[5, '5'], [9, '9']] },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) { return `${s.innings} manches`; },
  init(st) { st.ps = st.players.map(() => ({ runs: 0 })); },
  dart(st, d) {
    if (d.s !== cycTarget(st.round)) return {};
    st.ps[st.cur].runs += d.m;
    st.stats[st.cur].hits++;
    return {};
  },
  roundEnd(st) { return endAfterRounds(st, st.settings.innings); },
  key(st, i) { return st.ps[i].runs; },
  card(st, i) { return { score: st.ps[i].runs, sub: ['runs'] }; },
  hint(st) { return `Manche ${st.round}/${st.settings.innings} · Cible : <b>${cycTarget(st.round)}</b>`; },
  targets(st) { return [cycTarget(st.round)]; },
});

/* ------------------------------------------------------------------ */
/* Golf                                                               */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'golf',
  name: 'Golf',
  icon: '⛳',
  cat: 'fun',
  desc: 'Le moins de coups sur 9 ou 18 trous',
  rules: 'Trou 1 = numéro 1, trou 2 = numéro 2, etc. Sur chaque trou, on garde la meilleure fléchette du tour : double = 1 coup, triple = 2 coups, simple = 3 coups, raté = 5 coups. Le plus petit total gagne.',
  min: 1, max: 8,
  input: 'dart',
  low: true,
  settings: [
    { key: 'holes', label: 'Trous', type: 'seg', def: 9, options: [[9, '9'], [18, '18']] },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) { return `${s.holes} trous`; },
  init(st) { st.ps = st.players.map(() => ({ strokes: 0, holes: [] })); },
  strokes(st, d) {
    if (d.s !== cycTarget(st.round)) return 5;
    return { 2: 1, 3: 2, 1: 3 }[d.m];
  },
  dart(st, d) {
    if (this.strokes(st, d) === 1) return { endTurn: true, flash: { text: 'Birdie !', kind: 'good' } };
    return {};
  },
  turnEnd(st) {
    const best = Math.min(...st.turn.map(d => this.strokes(st, d)), 5);
    st.ps[st.cur].strokes += best;
    st.ps[st.cur].holes.push(best);
  },
  roundEnd(st) { return endAfterRounds(st, st.settings.holes); },
  key(st, i) { return st.ps[i].strokes; },
  card(st, i) {
    const h = st.ps[i].holes;
    return { score: st.ps[i].strokes, sub: [h.length ? 'Dernier trou : ' + h[h.length - 1] : 'coups'] };
  },
  hint(st) {
    const cur = st.turn.length ? Math.min(...st.turn.map(d => this.strokes(st, d))) : null;
    return `Trou ${st.round}/${st.settings.holes} · Cible : <b>${cycTarget(st.round)}</b>` + (cur ? ` · coups : <b>${cur}</b>` : '');
  },
  targets(st) { return [cycTarget(st.round)]; },
});

/* ------------------------------------------------------------------ */
/* Gotcha                                                             */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'gotcha',
  name: 'Gotcha',
  icon: '😈',
  cat: 'fun',
  desc: 'Atteins le score exact… et renvoie les autres à zéro',
  rules: 'On part de 0 et il faut atteindre exactement le score cible. Si tu tombes pile sur le score d\'un adversaire, il retombe à 0 ! Si tu dépasses la cible, ton tour est annulé (bust).',
  min: 2, max: 8,
  input: 'dart',
  settings: [
    { key: 'target', label: 'Score à atteindre', type: 'seg', def: 301, options: [[201, '201'], [301, '301'], [501, '501']] },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) { return `${s.target} pile`; },
  init(st) { st.ps = st.players.map(() => ({ pts: 0, start: 0 })); },
  turnStart(st) { st.ps[st.cur].start = st.ps[st.cur].pts; },
  dart(st, d) {
    const p = st.ps[st.cur], np = p.pts + U.dartValue(d);
    if (np > st.settings.target) {
      p.pts = p.start;
      return { bust: true, flash: { text: 'BUST', kind: 'bust' } };
    }
    p.pts = np;
    if (np === st.settings.target) return { legWin: true };
    let flash = null;
    if (np > 0) st.ps.forEach((q, j) => {
      if (j !== st.cur && q.pts === np) {
        q.pts = 0;
        st.stats[st.cur].hits++;
        flash = { text: 'GOTCHA !', kind: 'good' };
      }
    });
    return { flash };
  },
  key(st, i) { return st.ps[i].pts; },
  card(st, i) { return { score: st.ps[i].pts, sub: [`reste ${st.settings.target - st.ps[i].pts}`] }; },
  hint(st) {
    const p = st.ps[st.cur];
    const prey = st.ps.filter((q, j) => j !== st.cur && q.pts > p.pts && q.pts - p.pts <= 180).map(q => q.pts - p.pts);
    return `Reste <b>${st.settings.target - p.pts}</b>` + (prey.length ? ` · Gotcha possible avec <b>${prey.join(', ')}</b>` : '');
  },
  targets() { return []; },
});

/* ------------------------------------------------------------------ */
/* Bob's 27 (entraînement aux doubles)                                */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'bobs27',
  name: 'Bob\'s 27',
  icon: '🎓',
  cat: 'training',
  desc: 'Entraînement aux doubles, de D1 à D20',
  rules: 'On commence avec 27 points. Tour 1 : on vise D1, tour 2 : D2… jusqu\'à D20 (puis le bull). Chaque double touché rapporte sa valeur. Si aucune des 3 fléchettes ne touche le double, on perd sa valeur. À 0 ou moins, c\'est terminé.',
  min: 1, max: 8,
  input: 'dart',
  settings: [
    { key: 'bull', label: 'Terminer par le bull', type: 'switch', def: true },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) { return s.bull ? 'D1 → Bull' : 'D1 → D20'; },
  last(st) { return st.settings.bull ? 21 : 20; },
  tgt(st) { return st.round > 20 ? 25 : st.round; },
  init(st) { st.ps = st.players.map(() => ({ pts: 27, out: false, outRound: 0, hits: 0 })); },
  isOut(st, i) { return st.ps[i].out; },
  turnStart(st) { st.ps[st.cur].hits = 0; },
  dart(st, d) {
    const t = this.tgt(st);
    if (d.s === t && d.m === 2) {
      st.ps[st.cur].hits++;
      st.ps[st.cur].pts += t * 2;
      st.stats[st.cur].hits++;
    }
    return {};
  },
  turnEnd(st, info) {
    const p = st.ps[st.cur];
    if (!p.hits && !info.legWin) {
      p.pts -= this.tgt(st) * 2;
      if (p.pts <= 0) {
        p.out = true;
        p.outRound = st.round;
        return { flash: { text: 'Éliminé', kind: 'bust' } };
      }
    }
  },
  roundEnd(st) {
    if (st.round >= this.last(st) || st.ps.every(p => p.out)) {
      const best = Engine.bestPlayer(st);
      return { legWin: best === -1 ? Engine.ranking(st)[0] : best };
    }
  },
  key(st, i) {
    const p = st.ps[i];
    return p.out ? p.outRound * 10000 - 1e9 + p.pts : p.pts;
  },
  card(st, i) {
    return { score: st.ps[i].pts, sub: [], tag: st.ps[i].out ? '<span class="badge dark">éliminé</span>' : '' };
  },
  hint(st) {
    const t = this.tgt(st);
    return `Tour ${st.round}/${this.last(st)} · Cible : <b>${t === 25 ? 'Bull' : 'D' + t}</b> (±${t * 2})`;
  },
  targets(st) { return [this.tgt(st)]; },
});

/* ------------------------------------------------------------------ */
/* Entraînement aux finishs                                           */
/* ------------------------------------------------------------------ */
defineMode({
  id: 'checkout',
  name: 'Finish',
  icon: '🏁',
  cat: 'training',
  desc: 'Un score à finir en 3 fléchettes',
  rules: 'À chaque tour, un score est tiré au sort (le même pour tout le monde). Il faut le finir en 3 fléchettes, en terminant par un double. Chaque finish réussi rapporte 1 point.',
  min: 1, max: 8,
  input: 'dart',
  settings: [
    { key: 'level', label: 'Difficulté', type: 'seg', def: 'medium', options: [['easy', '2–40'], ['medium', '41–100'], ['hard', '101–170'], ['mixed', 'Mélange']] },
    { key: 'rounds', label: 'Nombre de tours', type: 'seg', def: 10, options: [[5, '5'], [10, '10'], [20, '20']] },
    LEGS_MODE_SETTING,
    LEGS_SETTING,
  ],
  summary(s) {
    return { easy: '2–40', medium: '41–100', hard: '101–170', mixed: 'mélange' }[s.level] + ` · ${s.rounds} tours`;
  },
  pick(st) {
    const [lo, hi] = { easy: [2, 40], medium: [41, 100], hard: [101, 170], mixed: [2, 170] }[st.settings.level];
    for (;;) {
      const n = lo + Math.floor(Math.random() * (hi - lo + 1));
      if (Checkout.suggest(n, 3, 'double')) return n;
    }
  },
  init(st) {
    st.g.list = [];
    st.ps = st.players.map(() => ({ ok: 0, rest: 0, done: false }));
  },
  target(st) {
    while (st.g.list.length < st.round) st.g.list.push(this.pick(st));
    return st.g.list[st.round - 1];
  },
  turnStart(st) {
    const p = st.ps[st.cur];
    p.rest = this.target(st);
    p.done = false;
  },
  dart(st, d) {
    const p = st.ps[st.cur], S = st.stats[st.cur];
    if (p.rest === 50 || (p.rest <= 40 && p.rest % 2 === 0)) S.coA++;
    const nr = p.rest - U.dartValue(d);
    if (nr < 0 || nr === 1 || (nr === 0 && d.m !== 2)) {
      p.rest = this.target(st);
      return { endTurn: true, flash: { text: 'Raté', kind: 'bust' } };
    }
    p.rest = nr;
    if (nr === 0) {
      p.ok++;
      S.coH++;
      S.bestCo = Math.max(S.bestCo || 0, this.target(st));
      return { endTurn: true, flash: { text: 'Check-out !', kind: 'good' } };
    }
    return {};
  },
  roundEnd(st) { return endAfterRounds(st, st.settings.rounds); },
  key(st, i) { return st.ps[i].ok; },
  card(st, i) { return { score: st.ps[i].ok, sub: [`réussis / ${Math.min(st.round, st.settings.rounds)}`] }; },
  hint(st) {
    const p = st.ps[st.cur];
    const route = Checkout.suggest(p.rest, 3 - st.turn.length, 'double');
    return `Tour ${st.round}/${st.settings.rounds} · Reste <b>${p.rest}</b>` + (route ? ` · ${Checkout.label(route)}` : '');
  },
  targets() { return []; },
});

const MODE_CATS = [
  ['classic', 'Classiques'],
  ['fun', 'Pour s\'amuser'],
  ['training', 'Entraînement'],
];
