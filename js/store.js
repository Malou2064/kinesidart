// Stockage local (dans le navigateur de l'appareil).
// Toutes les lectures/écritures passent par ici ; save() signale les changements
// à la synchronisation en ligne (js/sync.js).
const Store = (() => {
  const KEY = 'kinesidart.v1';
  const empty = () => ({ version: 1, players: [], matches: [], tournaments: [], current: null, lastSetup: {} });
  let db;

  function load() {
    try {
      db = Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || '{}'));
    } catch (e) {
      db = empty();
    }
  }
  // fromSync : enregistrement fait par la synchronisation elle-même (ne relance pas d'envoi)
  function save(fromSync) {
    let changed = false;
    if (typeof Sync !== 'undefined') changed = Sync.track();
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch (e) {
      UI.toast('Impossible d\'enregistrer (stockage plein ?)');
    }
    if (changed && !fromSync) Sync.schedule();
  }
  load();

  return {
    get db() { return db; },
    save,

    // Joueurs
    players() {
      return db.players.filter(p => !p.archived).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    },
    player(id) {
      return db.players.find(p => p.id === id);
    },
    addPlayer(name, color) {
      const used = db.players.map(p => p.color);
      const p = {
        id: U.uid(),
        name: name.trim(),
        color: color || U.COLORS.find(c => !used.includes(c)) || U.COLORS[db.players.length % U.COLORS.length],
        createdAt: Date.now(),
      };
      db.players.push(p);
      save();
      return p;
    },
    updatePlayer(id, patch) {
      Object.assign(this.player(id), patch);
      save();
    },
    archivePlayer(id) {
      this.player(id).archived = true;
      save();
    },

    // Parties terminées
    addMatch(rec) {
      db.matches.unshift(rec);
      save();
    },
    match(id) {
      return db.matches.find(m => m.id === id);
    },
    deleteMatch(id) {
      db.matches = db.matches.filter(m => m.id !== id);
      save();
    },

    // Partie en cours (reprise possible après fermeture de l'appli)
    setCurrent(state) {
      db.current = state;
      save();
    },
    clearCurrent() {
      db.current = null;
      save();
    },

    // Tournois
    tournament(id) {
      return db.tournaments.find(t => t.id === id);
    },
    addTournament(t) {
      db.tournaments.unshift(t);
      save();
    },
    deleteTournament(id) {
      db.tournaments = db.tournaments.filter(t => t.id !== id);
      save();
    },

    // Derniers réglages utilisés par mode
    lastSetup(modeId) {
      return db.lastSetup[modeId];
    },
    setLastSetup(modeId, settings) {
      db.lastSetup[modeId] = settings;
      save();
    },

    // Sauvegarde / restauration manuelle (fichier JSON)
    exportJSON() {
      return JSON.stringify(Object.assign({}, db, { current: null, sync: undefined, syncConf: undefined }), null, 1);
    },
    importJSON(text) {
      const data = JSON.parse(text);
      if (!Array.isArray(data.players) || !Array.isArray(data.matches)) throw new Error('Fichier non reconnu');
      db = Object.assign(empty(), data, { current: null, sync: db.sync, syncConf: db.syncConf });
      save();
    },
  };
})();
