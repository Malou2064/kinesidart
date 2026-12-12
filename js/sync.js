// Synchronisation en ligne entre appareils d'un même groupe (Supabase).
// Principe : chaque joueur / partie / tournoi est un élément avec une date de modification.
// Store.save() repère ce qui a changé (empreinte) ; on envoie ces changements et on récupère
// ceux des autres ; en cas de conflit, la modification la plus récente l'emporte
// (les résultats de tournoi saisis sur deux appareils sont fusionnés).
const Sync = (() => {
  const KINDS = { player: 'players', match: 'matches', tournament: 'tournaments' };
  const PAGE = 1000;
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans I, O, 0, 1
  let busy = false, timer = null, again = false;
  const matchCache = new WeakMap(); // les parties ne changent pas : on évite de recalculer
  const listeners = [];

  const db = () => Store.db;
  function meta() {
    const d = db();
    if (!d.sync) d.sync = { group: null, cursor: null, hashes: {}, ts: {}, dirty: {}, lastSync: null, error: null, joinPending: false };
    return d.sync;
  }
  function conf() {
    const c = (typeof SYNC_CONFIG !== 'undefined' && SYNC_CONFIG.url) ? SYNC_CONFIG : (db().syncConf || {});
    return c.url && c.key ? { url: c.url.replace(/\/+$/, ''), key: c.key, fromFile: c === SYNC_CONFIG } : null;
  }

  function hash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + str.length.toString(36);
  }
  function hashOf(kind, item) {
    if (kind === 'match') {
      const c = matchCache.get(item);
      if (c) return c;
      const h = hash(JSON.stringify(item));
      matchCache.set(item, h);
      return h;
    }
    return hash(JSON.stringify(item));
  }

  // Repère les éléments ajoutés, modifiés ou supprimés depuis la dernière fois
  function track() {
    const s = meta(), now = Date.now(), seen = {};
    let changed = false;
    for (const [kind, list] of Object.entries(KINDS)) {
      for (const item of db()[list]) {
        const key = kind + ':' + item.id;
        seen[key] = 1;
        const h = hashOf(kind, item);
        if (s.hashes[key] !== h) {
          s.hashes[key] = h;
          s.ts[key] = Math.max(now, (s.ts[key] || 0) + 1);
          if (s.group) { s.dirty[key] = 1; changed = true; }
        }
      }
    }
    for (const key of Object.keys(s.hashes)) {
      if (!seen[key]) {
        delete s.hashes[key];
        s.ts[key] = Math.max(now, (s.ts[key] || 0) + 1);
        if (s.group) { s.dirty[key] = 1; changed = true; }
      }
    }
    return changed;
  }

  function find(kind, id) {
    return db()[KINDS[kind]].find(x => x.id === id);
  }
  function put(kind, data) {
    const list = db()[KINDS[kind]];
    const k = list.findIndex(x => x.id === data.id);
    if (k >= 0) list[k] = data;
    else if (kind === 'player') list.push(data);
    else {
      // parties et tournois : les plus récents en premier
      const d = data.date || data.createdAt || 0;
      const at = list.findIndex(x => (x.date || x.createdAt || 0) < d);
      if (at < 0) list.push(data); else list.splice(at, 0, data);
    }
  }
  function remove(kind, id) {
    const d = db();
    d[KINDS[kind]] = d[KINDS[kind]].filter(x => x.id !== id);
  }

  // Deux appareils ont saisi des résultats dans le même tournoi : on garde tous les résultats
  function mergeTournament(local, remote) {
    const t = U.clone(remote);
    for (const lm of local.matches) {
      const rm = t.matches.find(x => x.id === lm.id);
      if (rm && lm.winner && !rm.winner) Object.assign(rm, { winner: lm.winner, recordId: lm.recordId, legs: lm.legs, bye: lm.bye });
    }
    if (t.format === 'ko') {
      t.matches.slice().sort((a, b) => a.round - b.round).forEach(m => m.winner && Tournaments.feed(t, m));
    }
    Tournaments.autoAdvance(t);
    return t;
  }

  // Un résultat de tournoi manquant est retrouvé grâce aux parties enregistrées
  // (chaque partie de tournoi garde l'identifiant de son match)
  function reconcile() {
    const d = db();
    let fixed = 0;
    for (const rec of d.matches) {
      const meta = rec.meta;
      if (!meta || !meta.tournamentId) continue;
      const t = d.tournaments.find(x => x.id === meta.tournamentId);
      const m = t && t.matches.find(x => x.id === meta.matchId);
      if (!m || m.winner || !rec.players.some(p => p.id === rec.winnerId)) continue;
      m.winner = rec.winnerId;
      m.recordId = rec.id;
      const ia = rec.players.findIndex(p => p.id === m.a), ib = rec.players.findIndex(p => p.id === m.b);
      const sc = rec.useSets ? rec.sets : rec.legs;
      m.legs = [sc[ia], sc[ib]];
      Tournaments.feed(t, m);
      Tournaments.autoAdvance(t);
      fixed++;
    }
    return fixed;
  }

  function apply(row, remoteIds) {
    const s = meta(), key = row.kind + ':' + row.id;
    if (!KINDS[row.kind]) return false;
    if (row.kind === 'player' && !row.deleted) remoteIds.add(row.id);
    const localTs = s.ts[key] || 0;
    const local = find(row.kind, row.id);
    // tournoi modifié des deux côtés : on fusionne les résultats, quelle que soit la version la plus récente
    if (s.dirty[key] && row.kind === 'tournament' && local && !row.deleted && row.data) {
      put('tournament', mergeTournament(local, row.data));
      s.ts[key] = Math.max(Date.now(), row.updated_at + 1);
      s.hashes[key] = null; // sera recalculée et renvoyée
      return true;
    }
    if (row.updated_at <= localTs) return false; // notre version est aussi récente ou plus
    if (row.deleted || !row.data) {
      if (!local) { s.ts[key] = row.updated_at; delete s.dirty[key]; return false; }
      remove(row.kind, row.id);
      delete s.hashes[key];
    } else {
      put(row.kind, row.data);
      s.hashes[key] = hashOf(row.kind, row.data);
    }
    s.ts[key] = row.updated_at;
    delete s.dirty[key];
    return true;
  }

  // À l'arrivée dans un groupe : un joueur déjà présent dans le groupe sous le même nom
  // remplace le joueur local (ses parties lui sont rattachées)
  function dedupePlayers(remoteIds) {
    const d = db();
    const byName = {};
    d.players.filter(p => remoteIds.has(p.id) && !p.archived).forEach(p => (byName[p.name.trim().toLowerCase()] = p.id));
    const remap = {};
    d.players.forEach(p => {
      if (remoteIds.has(p.id)) return;
      const target = byName[p.name.trim().toLowerCase()];
      if (target) remap[p.id] = target;
    });
    if (!Object.keys(remap).length) return 0;
    const R = id => remap[id] || id;
    for (const m of d.matches) {
      if (!m.players.some(p => remap[p.id])) continue;
      m.players.forEach(p => {
        if (remap[p.id]) {
          p.id = remap[p.id];
          const np = d.players.find(x => x.id === p.id);
          if (np) { p.name = np.name; p.color = np.color; }
        }
      });
      m.winnerId = R(m.winnerId);
      if (m.winnerIds) m.winnerIds = m.winnerIds.map(R);
      if (m.ranking) m.ranking = m.ranking.map(R);
      if (m.teams) m.teams.forEach(t => (t.memberIds = t.memberIds.map(R)));
      matchCache.delete(m);
    }
    for (const t of d.tournaments) {
      t.playerIds = t.playerIds.map(R);
      t.champion = t.champion && R(t.champion);
      t.matches.forEach(m => { m.a = m.a && R(m.a); m.b = m.b && R(m.b); m.winner = m.winner && R(m.winner); });
    }
    d.lastPlayers = (d.lastPlayers || []).map(R).filter((x, i, a) => a.indexOf(x) === i);
    if (d.current) {
      (d.current.players || []).forEach(p => {
        if (remap[p.id]) p.id = remap[p.id];
        (p.members || []).forEach(m => { if (remap[m.id]) m.id = remap[m.id]; });
      });
    }
    d.players = d.players.filter(p => !remap[p.id]);
    return Object.keys(remap).length;
  }

  async function rpc(name, body) {
    const c = conf();
    if (!c) throw new Error('Synchronisation non configurée');
    const res = await fetch(`${c.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: c.key, Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      let msg = res.status + '';
      try { const j = await res.json(); msg = j.message || j.hint || msg; } catch (e) { /* réponse non JSON */ }
      throw new Error(msg);
    }
    return res.json();
  }

  async function pull() {
    const s = meta(), remoteIds = new Set();
    let applied = 0;
    for (;;) {
      // petite marge de recouvrement : un élément déjà reçu est simplement ignoré
      const since = s.cursor ? new Date(Date.parse(s.cursor) - 30000).toISOString() : null;
      const rows = await rpc('kd_pull', { p_group: s.group, p_since: since });
      const group = s.group;
      if (meta().group !== group) return 0; // groupe quitté entre-temps
      rows.forEach(r => { if (apply(r, remoteIds)) applied++; });
      if (rows.length) s.cursor = rows[rows.length - 1].server_ts;
      if (rows.length < PAGE) break;
    }
    if (s.joinPending) {
      // on connaît tout le groupe : on peut fusionner les joueurs en double
      if (dedupePlayers(remoteIds)) applied++;
      s.joinPending = false;
    }
    return applied;
  }

  async function push() {
    const s = meta();
    const keys = Object.keys(s.dirty);
    for (let i = 0; i < keys.length; i += 200) {
      const part = keys.slice(i, i + 200);
      const snap = {};
      const rows = part.map(key => {
        const [kind, ...rest] = key.split(':');
        const id = rest.join(':');
        const item = find(kind, id);
        snap[key] = s.ts[key];
        return { kind, id, data: item || null, updated_at: s.ts[key] || Date.now(), deleted: !item };
      });
      await rpc('kd_push', { p_group: s.group, p_rows: rows });
      part.forEach(key => { if (s.ts[key] === snap[key]) delete s.dirty[key]; });
    }
  }

  async function run() {
    const s = meta();
    if (!s.group || !conf()) return;
    if (busy) { again = true; return; }
    busy = true;
    notify();
    let applied = 0;
    try {
      applied = await pull();
      applied += reconcile();
      track();          // fusion de tournois / joueurs : à renvoyer
      await push();
      s.lastSync = Date.now();
      s.error = null;
    } catch (e) {
      s.error = navigator.onLine === false ? 'Hors connexion : envoi au retour du réseau'
        : e instanceof TypeError ? 'Serveur injoignable : vérifie la connexion'
        : (e.message || 'Erreur');
    }
    busy = false;
    Store.save(true);
    notify(applied);
    if (again) { again = false; schedule(300); }
  }

  function schedule(delay = 1500) {
    if (!meta().group || !conf()) return;
    clearTimeout(timer);
    timer = setTimeout(run, delay);
  }

  function notify(applied) {
    listeners.forEach(f => f(applied || 0));
  }

  function newCode() {
    const b = new Uint8Array(12);
    crypto.getRandomValues(b);
    const c = [...b].map(x => ALPHABET[x % 32]).join('');
    return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;
  }
  function normalize(code) {
    const c = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return c.length === 12 ? `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}` : null;
  }

  function join(code) {
    const s = meta();
    s.group = code;
    s.cursor = null;
    s.error = null;
    s.joinPending = true;
    s.dirty = {};
    Object.keys(s.hashes).forEach(k => (s.dirty[k] = 1)); // tout ce qu'on a déjà est à partager
    Store.save(true);
    return run();
  }
  function leave() {
    const s = meta();
    s.group = null;
    s.cursor = null;
    s.dirty = {};
    s.error = null;
    s.lastSync = null;
    Store.save(true);
  }

  function status() {
    const s = meta();
    return { configured: !!conf(), fromFile: !!(conf() && conf().fromFile), group: s.group, lastSync: s.lastSync, error: s.error, pending: Object.keys(s.dirty).length, busy };
  }

  function start() {
    track();
    Store.save(true);
    const tick = () => { if (document.visibilityState === 'visible') run(); };
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    setInterval(tick, 30000);
    run();
  }

  return {
    track, schedule, run, start, join, leave, status, newCode, normalize, conf,
    onChange: f => listeners.push(f),
    setConf(url, key) { db().syncConf = { url: url.trim(), key: key.trim() }; Store.save(true); },
  };
})();
