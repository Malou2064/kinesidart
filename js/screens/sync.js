// Écran « Synchronisation » : partager joueurs, parties et tournois entre les appareils du groupe
const CLOUD_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10.5a4.5 4.5 0 00.6-8.96A6 6 0 006.2 10.2 4 4 0 007 18z"/></svg>';

Screens.sync = {
  joinCode: '',
  showConf: false,

  // Petit indicateur pour l'accueil
  badge() {
    const s = Sync.status();
    let dot = 'off', label = 'Synchro';
    if (s.group) {
      dot = s.error ? 'err' : s.busy || s.pending ? 'busy' : 'ok';
      label = s.error ? 'Erreur' : s.busy ? 'Synchro…' : 'Synchronisé';
    }
    return `<button class="sync-chip ${dot}" data-nav="/sync" aria-label="Synchronisation">${CLOUD_ICON}<i></i><span>${label}</span></button>`;
  },

  ago(ts) {
    if (!ts) return 'jamais';
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return 'à l\'instant';
    if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
    return U.date(ts);
  },

  render(param) {
    const s = Sync.status();
    if (param && !s.group) this.joinCode = param;
    const c = Sync.conf();
    const confForm = `
      <div class="field"><label>Adresse du projet Supabase</label>
        <input class="text-input" id="sync-url" placeholder="https://xxxx.supabase.co" value="${U.esc(c && !c.fromFile ? c.url : '')}" autocomplete="off" autocapitalize="off"></div>
      <div class="field"><label>Clé publique (anon public)</label>
        <input class="text-input" id="sync-key" placeholder="eyJhbGciOi…" value="${U.esc(c && !c.fromFile ? c.key : '')}" autocomplete="off" autocapitalize="off"></div>
      <button class="btn block" data-a="save-conf">Enregistrer</button>
      <div class="hint">Ces informations sont dans Supabase → Project Settings → API. Pour éviter que chacun les saisisse, renseigne-les plutôt dans <b>js/config.js</b> avant la mise en ligne (voir le README).</div>`;

    let body;
    if (!s.configured) {
      body = `
        <div class="card">
          <div class="card-title">${CLOUD_ICON} À configurer</div>
          <p class="muted" style="margin-top:0;font-weight:600">La synchronisation a besoin d'une petite base de données en ligne gratuite (Supabase). À faire une seule fois par la personne qui met l'appli en ligne : la marche à suivre est dans le README.</p>
          ${confForm}
        </div>`;
    } else if (!s.group) {
      body = `
        <div class="card">
          <div class="card-title">${UI.ICONS.users} Rejoindre le groupe</div>
          <p class="muted" style="margin-top:0;font-weight:600">Saisis le code donné par un collègue (il le trouve sur cet écran, sur son appareil).</p>
          <input class="text-input code-input" id="sync-code" placeholder="XXXX-XXXX-XXXX" value="${U.esc(this.joinCode)}" autocomplete="off" autocapitalize="characters" spellcheck="false">
          <div class="spacer"></div>
          <button class="btn block coral big" data-a="join">Rejoindre</button>
        </div>
        <div class="spacer"></div>
        <div class="card">
          <div class="card-title">${UI.ICONS.plus} Premier appareil ?</div>
          <p class="muted" style="margin-top:0;font-weight:600">Crée le groupe ici, puis donne le code aux collègues. Tes joueurs et tes parties seront partagés.</p>
          <button class="btn block" data-a="create">Créer un groupe</button>
        </div>
        <div class="spacer"></div>
        <p class="small muted" style="text-align:center">Tes données restent aussi sur cet appareil : l'appli marche toujours hors connexion.</p>`;
    } else {
      const state = s.error
        ? `<span style="color:var(--danger)">⚠️ ${U.esc(s.error)}</span>`
        : s.busy ? 'Synchronisation en cours…'
        : s.pending ? `${s.pending} modification${s.pending > 1 ? 's' : ''} en attente`
        : `✓ À jour · ${this.ago(s.lastSync)}`;
      body = `
        <div class="winner-card" style="${UI.pc('#1f5fe0')}">
          <div class="lbl">Code du groupe</div>
          <h2 class="group-code">${U.esc(s.group)}</h2>
          <div class="meta">Les collègues saisissent ce code dans Synchronisation pour partager les stats.</div>
          <div class="spacer"></div>
          <button class="btn" data-a="copy" style="background:#fff;color:#0b1222">Copier le code</button>
        </div>
        <div class="spacer"></div>
        <div class="card">
          <div class="card-title">${CLOUD_ICON} État</div>
          <p style="margin:0 0 14px;font-weight:700">${state}</p>
          <button class="btn block coral" data-a="now">Synchroniser maintenant</button>
          <div class="hint">La synchro se fait toute seule : à l'ouverture de l'appli, après chaque partie et toutes les 30 secondes. Hors connexion, les parties sont envoyées dès le retour du réseau.</div>
        </div>
        <div class="spacer"></div>
        <button class="btn block danger" data-a="leave">Quitter le groupe</button>`;
    }
    return `
      ${UI.topbar('Synchronisation')}
      <div class="page">
        ${body}
        ${s.configured && !s.fromFile ? `<div class="spacer"></div><button class="btn block ghost" data-a="toggle-conf" style="min-height:40px;font-size:14px">Réglages du serveur</button>${this.showConf ? `<div class="card" style="margin-top:10px">${confForm}</div>` : ''}` : ''}
      </div>`;
  },

  actions: {
    'save-conf'() {
      const url = document.getElementById('sync-url').value.trim();
      const key = document.getElementById('sync-key').value.trim();
      if (!/^https?:\/\/.+/.test(url) || key.length < 20) return UI.toast('Adresse ou clé incomplète');
      Sync.setConf(url, key);
      Screens.sync.showConf = false;
      UI.toast('Serveur enregistré');
      App.render();
    },
    'toggle-conf'() {
      Screens.sync.showConf = !Screens.sync.showConf;
      App.render();
    },
    async create() {
      if (!(await UI.confirm('Créer un groupe ?', 'Tes joueurs, parties et tournois seront envoyés en ligne et partagés avec les collègues qui ont le code.', 'Créer'))) return;
      await Screens.sync.enter(Sync.newCode());
    },
    async join() {
      const raw = document.getElementById('sync-code').value;
      const code = Sync.normalize(raw);
      if (!code) return UI.toast('Le code comporte 12 lettres ou chiffres');
      Screens.sync.joinCode = raw;
      await Screens.sync.enter(code);
    },
    async now() {
      await Sync.run();
      const s = Sync.status();
      UI.toast(s.error ? 'Échec : ' + s.error : 'Synchronisé');
    },
    async copy() {
      const code = Sync.status().group;
      try {
        await navigator.clipboard.writeText(code);
        UI.toast('Code copié');
      } catch (e) {
        UI.toast('Code : ' + code);
      }
    },
    async leave() {
      if (await UI.confirm('Quitter le groupe ?', 'Cet appareil ne sera plus synchronisé. Les données déjà présentes restent sur l\'appareil.', 'Quitter', true)) {
        Sync.leave();
        App.render();
      }
    },
  },

  async enter(code) {
    UI.toast('Connexion au groupe…');
    await Sync.join(code);
    const s = Sync.status();
    if (s.error) {
      UI.toast('Échec : ' + s.error);
      Sync.leave();
    } else {
      this.joinCode = '';
      const n = Store.players().length;
      UI.toast(`Groupe rejoint · ${n} joueur${n > 1 ? 's' : ''}`);
    }
    App.render();
  },
};
