// Écran de jeu
Screens.game = {
  mult: 1,
  typed: '',
  page: 0,          // page de stats affichée sur les cartes joueurs (0 ou 1)
  botTimer: null,

  padPref() {
    return Store.db.padMode || 'visit';
  },
  confirmPref() {
    return Store.db.confirmTurn !== false;
  },
  botTurn(st) {
    return !st.over && Engine.thrower(st).bot;
  },

  render() {
    const st = Store.db.current;
    if (!st || st.over) return App.go('/', true);
    const m = MODES[st.modeId];
    const meta = st.meta && st.meta.tournamentId ? Store.tournament(st.meta.tournamentId) : null;
    const fmt = Engine.formatLabel(st.settings);
    const title = fmt || m.name;
    const sub = (meta ? '🏆 ' + meta.name + ' · ' : '') + (fmt ? m.name + ' · ' : '') + m.summary(st.settings) + (st.legNo > 1 ? ` · Manche ${st.legNo}` : '');
    const I = UI.ICONS;
    return `
      <div class="game">
        <header class="topbar">
          <button class="icon-btn" data-a="menu" aria-label="Menu">${I.exit}</button>
          <h1>${U.esc(title)}<span class="sub">${U.esc(sub)}</span></h1>
          <button class="icon-btn" data-a="rules" aria-label="Règles">${I.info}</button>
        </header>
        <div class="game-main">
          ${m.board ? m.board(st) : this.cards(st)}
          ${this.turnCall(st)}
          ${this.strip(st)}
          ${this.hintBar(st)}
        </div>
        <div class="game-bottom">${this.pad(st)}</div>
      </div>`;
  },

  // 2e page de statistiques (on glisse ou on touche les cartes)
  page2(st, i) {
    const S = st.stats[i];
    if (st.modeId === 'x01') {
      return [
        ['9 premières', U.avg3(S.f9p, S.f9d)],
        ['Finish %', U.pct(S.coH, S.coA)],
        ['180 · 140+ · 100+', `${S.s180} · ${S.s140} · ${S.s100}`],
      ];
    }
    return [
      ['Fléchettes', S.darts],
      ['Touches', S.hits || S.marks || 0],
      ['Manches gagnées', st.legs[i] + (st.sets[i] ? ` (${st.sets[i]} sets)` : '')],
    ];
  },

  cards(st) {
    const m = MODES[st.modeId];
    const cls = st.n > 2 ? 'many' : st.n === 2 ? 'cols-2' : '';
    return `<div class="players ${cls}" data-a="flip">${st.players.map((pl, i) => {
      const c = m.card(st, i);
      const out = Engine.isOut(st, i);
      let sub = this.page === 1 ? this.page2(st, i) : (c.sub || []);
      const th = Engine.thrower(st, i);
      if (st.teams) sub = [['Lanceur', th.bot ? 'Robot ' + th.level : U.esc(th.name)]].concat(sub.slice(0, 2));
      const subHtml = sub.map(s => Array.isArray(s) ? `<span>${s[0]}<i>${s[1]}</i></span>` : `<span>${s}</span>`).join('');
      const who = Engine.thrower(st, i);
      return `<div class="pcard ${i === st.cur ? 'active' : ''} ${out ? 'out' : ''}" style="${UI.pc(pl.color)}">
        <div class="pname">${UI.avatar(who)}<span>${U.esc(pl.name)}${who.bot && !st.teams ? ' 🤖' : ''}</span>${Engine.legsLabel(st, i)}</div>
        <div class="pscore">${c.score}</div>
        <div class="psub">${subHtml}</div>
        ${c.tag ? `<div class="tag">${c.tag}</div>` : ''}
        <div class="dots"><i class="${this.page === 0 ? 'on' : ''}"></i><i class="${this.page === 1 ? 'on' : ''}"></i></div>
      </div>`;
    }).join('')}</div>`;
  },

  turnCall(st) {
    const cur = st.players[st.cur];
    const who = Engine.thrower(st);
    const lt = st.lastTurn;
    let prev = '';
    if (st.pending) {
      prev = `<small>${st.pending.legWin !== null ? 'Manche gagnée ! ' : st.pending.bust ? 'Bust. ' : ''}Vérifie les fléchettes puis appuie sur « Envoyer ».</small>`;
    } else if (lt && st.n > 1) {
      const tot = lt.total ?? lt.darts.reduce((a, d) => a + U.dartValue(d), 0);
      const detail = lt.darts.length ? ` (${lt.darts.map(U.dartLabel).join(' · ')})` : '';
      prev = `<small>Précédent — ${U.esc(lt.thrower || st.players[lt.player].name)} : ${lt.bust ? 'bust' : tot}${detail}</small>`;
    }
    const col = cur.color === '#5b6b8c' ? 'var(--text)' : cur.color === '#1f5fe0' ? 'var(--brand-2)' : cur.color;
    const txt = who.bot ? `${U.esc(who.name)} lance… 🤖` : st.n > 1 ? `C'est au tour de ${U.esc(who.name)} !` : 'À toi de jouer !';
    return `<div class="turn-call" style="color:${col}">${txt}${prev}</div>`;
  },

  strip(st) {
    const usesVisit = MODES[st.modeId].input === 'x01' && this.padPref() === 'visit' && !this.botTurn(st);
    if (usesVisit) return '';
    const slots = [0, 1, 2].map(k => {
      const d = st.turn[k];
      return `<div class="slot ${d ? '' : 'empty'}">${d ? U.dartLabel(d) : k + 1}</div>`;
    }).join('');
    const tot = st.turn.reduce((a, d) => a + U.dartValue(d), 0);
    if (this.confirmPref() && !this.botTurn(st)) {
      return `<div class="turn-strip">${slots}<div class="sum">${tot}</div>
        <button class="send ${st.pending ? 'ready' : ''}" data-a="send">${st.turn.length || st.pending ? 'Envoyer' : 'Rien'}</button></div>`;
    }
    return `<div class="turn-strip">${slots}<div class="total">${tot}</div></div>`;
  },

  hintBar(st) {
    const h = MODES[st.modeId].hint(st);
    return h ? `<div class="hint-bar">${h}</div>` : '';
  },

  pad(st) {
    const m = MODES[st.modeId];
    if (this.botTurn(st)) return this.dartPad(st, false, true);
    if (m.input === 'x01' && this.padPref() === 'visit') return this.visitPad();
    return this.dartPad(st, m.input === 'x01', !!st.pending);
  },

  KEYPAD_ICON: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="4" height="4" rx="1"/><rect x="10" y="3" width="4" height="4" rx="1"/><rect x="17" y="3" width="4" height="4" rx="1"/><rect x="3" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/><rect x="17" y="10" width="4" height="4" rx="1"/><rect x="3" y="17" width="4" height="4" rx="1"/><rect x="10" y="17" width="4" height="4" rx="1"/><rect x="17" y="17" width="4" height="4" rx="1"/></svg>',
  DART_ICON: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  ERASE_ICON: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M8 5h12a1 1 0 011 1v12a1 1 0 01-1 1H8l-6-7z"/><path d="M11 9l6 6M17 9l-6 6"/></svg>',

  visitPad() {
    const t = this.typed;
    const k = n => `<button data-a="digit" data-v="${n}">${n}</button>`;
    return `<div class="pad">
      <div class="pad-display"><div class="val ${t ? '' : 'placeholder'}"><span>${t || 'Score de la volée'}</span><button class="send" data-a="submit">${t ? 'Envoyer' : 'Rien (0)'}</button></div></div>
      <div class="pad-num">
        ${k(1)}${k(2)}${k(3)}${k(4)}${k(5)}${k(6)}${k(7)}${k(8)}${k(9)}
        <button class="fn" data-a="padmode" data-v="dart" title="Saisir fléchette par fléchette">${this.DART_ICON}</button>
        ${k(0)}
        <button class="fn" data-a="erase" title="Effacer / annuler">${t ? this.ERASE_ICON : UI.ICONS.undo}</button>
      </div></div>`;
  },

  dartPad(st, canSwitch, locked) {
    const targets = MODES[st.modeId].targets(st) || [];
    const n = s => `<button data-a="hit" data-s="${s}" class="${targets.includes(s) ? 'target' : ''}">${s}</button>`;
    const mult = this.mult;
    const tb = targets.includes(25) ? 'style="color:var(--amber)"' : '';
    return `<div class="pad ${locked ? 'locked' : ''}">
      <div class="pad-mods">
        <button data-a="mult" data-v="1" class="${mult === 1 ? 'on' : ''}">Simple</button>
        <button data-a="mult" data-v="2" class="${mult === 2 ? 'on' : ''}">Double</button>
        <button data-a="mult" data-v="3" class="${mult === 3 ? 'on t' : ''}">Triple</button>
        <button data-a="bull" ${tb}>Bull<small>50</small></button>
        <button data-a="hit" data-s="25" data-m="1" ${tb}>Outer<small>25</small></button>
      </div>
      <div class="pad-grid">${[...Array(20)].map((_, i) => n(i + 1)).join('')}</div>
      <div class="pad-bottom">
        <button class="keep" data-a="undo" aria-label="Annuler">${UI.ICONS.undo}</button>
        <button class="miss" data-a="hit" data-s="0">Manqué</button>
        ${canSwitch ? `<button data-a="padmode" data-v="visit" aria-label="Score par volée">${this.KEYPAD_ICON}</button>` : '<button disabled></button>'}
      </div></div>`;
  },

  // Applique le résultat d'une action du moteur
  handle(res) {
    const st = Store.db.current;
    if (res.flash) UI.flash(res.flash.text, res.flash.kind);
    if (res.matchEnd) {
      const rec = Engine.toRecord(st);
      Store.addMatch(rec);
      if (st.meta && st.meta.tournamentId) Tournaments.recordResult(st.meta, rec);
      Store.clearCurrent();
      Engine.clearUndo();
      document.querySelector('.game-bottom').style.pointerEvents = 'none';
      setTimeout(() => App.go('/result/' + rec.id, true), res.flash ? 800 : 250);
      return;
    }
    if (res.legEnd) {
      const w = st.players[res.winner].name;
      if (!res.flash) UI.flash('Manche ' + w, 'good');
      UI.toast(`Manche remportée par ${w}`);
    }
    Store.save();
    App.render();
  },

  // Après chaque affichage : gestes de glissement et tour du robot
  afterRender() {
    const st = Store.db.current;
    if (!st || st.over) return;
    const el = document.querySelector('.players');
    if (el) {
      let x0 = null;
      el.addEventListener('touchstart', e => (x0 = e.touches[0].clientX), { passive: true });
      el.addEventListener('touchend', e => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 40) {
          this.page = dx < 0 ? 1 : 0;
          this.skipClick = true;
          App.render();
        }
      });
    }
    if (this.botTurn(st) && !this.botTimer) {
      this.botTimer = setTimeout(() => this.botStep(st.id), st.pending ? 1100 : 750);
    }
  },

  botStep(id) {
    this.botTimer = null;
    const st = Store.db.current;
    if (!st || st.id !== id || App.route.name !== 'game' || !this.botTurn(st) || document.querySelector('.modal')) return;
    if (st.pending) return this.handle(Engine.send(st));
    const d = Bot.nextDart(st, Engine.thrower(st).level);
    this.handle(Engine.dart(st, d, true));
  },

  showRules(modeId) {
    const m = MODES[modeId];
    UI.modal(`<h2>${m.icon} ${U.esc(m.name)}</h2>${m.rules.split('\n').map(l => `<p>${U.esc(l)}</p>`).join('')}
      <div class="btn-col"><button class="btn block" data-m="close">OK</button></div>`, (a, el, close) => close());
  },

  submitVisit() {
    const st = Store.db.current;
    if (this.botTurn(st)) return;
    const total = this.typed === '' ? 0 : parseInt(this.typed, 10);
    const impossible = [163, 166, 169, 172, 173, 175, 176, 178, 179];
    if (total > 180 || impossible.includes(total)) {
      this.typed = '';
      App.render();
      return UI.toast(total + ' est impossible en 3 fléchettes');
    }
    this.typed = '';
    const p = st.ps[st.cur];
    if (total === p.rest && total > 0) {
      const route = Checkout.suggest(total, 3, st.settings.out);
      if (!route) {
        App.render();
        return UI.toast(`${total} ne peut pas se finir en ${st.settings.out === 'double' ? 'double out' : 'master out'}`);
      }
      const min = [1, 2, 3].find(n => Checkout.suggest(total, n, st.settings.out));
      if (min === 3) return this.handle(Engine.visit(st, total, 3));
      UI.modal(`<h2>Finish ${total} 🎯</h2><p>En combien de fléchettes ?</p>
        <div class="btn-row">${[1, 2, 3].filter(n => n >= min).map(n => `<button class="btn big" data-m="${n}">${n}</button>`).join('')}</div>`,
      (a, el, close) => {
        close();
        this.handle(Engine.visit(Store.db.current, total, +a));
      });
      return;
    }
    this.handle(Engine.visit(st, total, 3));
  },

  onKey(e) {
    const st = Store.db.current;
    if (!st || document.querySelector('.modal') || this.botTurn(st)) return;
    const visit = MODES[st.modeId].input === 'x01' && this.padPref() === 'visit';
    if (visit) {
      if (/^[0-9]$/.test(e.key)) this.actions.digit({ dataset: { v: e.key } });
      else if (e.key === 'Backspace') this.actions.erase();
      else if (e.key === 'Enter') this.submitVisit();
      else return;
    } else if (e.key === 'Enter' && this.confirmPref()) {
      this.actions.send();
    } else if (e.key === 'Backspace') {
      this.actions.undo();
    } else return;
    e.preventDefault();
  },

  // Bloque la saisie pendant le tour du robot ou en attente d'« Envoyer »
  blocked(allowPending) {
    const st = Store.db.current;
    if (this.botTurn(st)) return true;
    if (st.pending && !allowPending) {
      UI.toast('Appuie sur « Envoyer » pour valider la volée');
      return true;
    }
    return false;
  },

  actions: {
    hit(el) {
      const G = Screens.game, st = Store.db.current;
      if (G.blocked()) return;
      const s = +el.dataset.s;
      const m = s === 0 ? 1 : el.dataset.m ? +el.dataset.m : G.mult;
      if (s === 25 && m === 3) return UI.toast('Pas de triple sur le bull');
      G.mult = 1;
      G.handle(Engine.dart(st, { s, m }, G.confirmPref()));
    },
    bull() {
      const G = Screens.game;
      if (G.blocked()) return;
      G.mult = 1;
      G.handle(Engine.dart(Store.db.current, { s: 25, m: 2 }, G.confirmPref()));
    },
    mult(el) {
      const G = Screens.game, v = +el.dataset.v;
      if (G.blocked()) return;
      G.mult = G.mult === v ? 1 : v;
      App.render();
    },
    send() {
      const G = Screens.game;
      if (G.blocked(true)) return;
      G.mult = 1;
      G.handle(Engine.send(Store.db.current));
    },
    flip() {
      const G = Screens.game;
      if (G.skipClick) return (G.skipClick = false);
      G.page = G.page ? 0 : 1;
      App.render();
    },
    digit(el) {
      const G = Screens.game;
      if (G.typed.length >= 3) return;
      G.typed = (G.typed + el.dataset.v).replace(/^0+(?=\d)/, '');
      App.render();
    },
    erase() {
      const G = Screens.game;
      if (!G.typed) return G.actions.undo();
      G.typed = G.typed.slice(0, -1);
      App.render();
    },
    submit() {
      Screens.game.submitVisit();
    },
    undo() {
      const G = Screens.game;
      if (G.typed) {
        G.typed = '';
        return App.render();
      }
      let prev = Engine.undo();
      if (!prev) return UI.toast('Rien à annuler');
      // on remonte jusqu'à la dernière action d'un joueur humain
      while (prev && !prev.over && Engine.thrower(prev).bot && Engine.canUndo()) prev = Engine.undo();
      if (Engine.thrower(prev).bot) return UI.toast('Rien à annuler');
      G.mult = 1;
      Store.setCurrent(prev);
      App.render();
    },
    padmode(el) {
      Store.db.padMode = el.dataset.v;
      Screens.game.typed = '';
      Store.save();
      App.render();
    },
    rules() {
      Screens.game.showRules(Store.db.current.modeId);
    },
    menu() {
      const G = Screens.game, st = Store.db.current;
      UI.modal(`<h2>Partie en cours</h2>
        <div class="field" style="padding-top:0"><div class="row"><label class="grow">Valider chaque volée avec « Envoyer »</label>
          <button type="button" class="switch ${G.confirmPref() ? 'on' : ''}" data-m="confirm"></button></div>
          <div class="hint">En saisie fléchette par fléchette : on vérifie ses 3 fléchettes avant de passer au joueur suivant.</div></div>
        <div class="btn-col">
          <button class="btn block" data-m="home">Mettre en pause (reprendre plus tard)</button>
          <button class="btn block" data-m="restart">Recommencer</button>
          <button class="btn block danger" data-m="abandon">Abandonner la partie</button>
          <button class="btn block ghost" data-m="close">Continuer à jouer</button>
        </div>`, async (a, el, close) => {
        if (a === 'confirm') {
          Store.db.confirmTurn = !G.confirmPref();
          Store.save();
          el.classList.toggle('on', G.confirmPref());
          // si on désactive en pleine volée en attente, on la valide
          if (!G.confirmPref() && st.pending) G.handle(Engine.send(st));
          else App.render();
          return;
        }
        close();
        if (a === 'home') App.go('/');
        if (a === 'restart' && await UI.confirm('Recommencer ?', 'Les scores de cette partie seront remis à zéro.', 'Recommencer', true)) {
          Store.setCurrent(Engine.restart(st));
          App.render();
        }
        if (a === 'abandon' && await UI.confirm('Abandonner la partie ?', 'Elle ne sera pas enregistrée dans les statistiques.', 'Abandonner', true)) {
          Store.clearCurrent();
          Engine.clearUndo();
          if (st.meta && st.meta.tournamentId) App.go('/tournament/' + st.meta.tournamentId, true);
          else App.go('/', true);
        }
      });
    },
  },
};
