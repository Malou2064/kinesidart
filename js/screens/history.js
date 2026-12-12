Screens.history = {
  nav: 'history',
  filter: 'all',
  render() {
    const all = Store.db.matches;
    const used = [...new Set(all.map(m => m.modeId))];
    const list = this.filter === 'all' ? all : all.filter(m => m.modeId === this.filter);
    return `
      ${UI.topbar('Historique', { back: false })}
      <div class="page">
        ${used.length > 1 ? `<div class="seg" style="margin-bottom:12px">
          <button class="${this.filter === 'all' ? 'on' : ''}" data-a="filter" data-v="all">Tout</button>
          ${used.map(id => `<button class="${this.filter === id ? 'on' : ''}" data-a="filter" data-v="${id}">${MODES[id] ? MODES[id].icon + ' ' + U.esc(MODES[id].name) : id}</button>`).join('')}
        </div>` : ''}
        <div class="list">
          ${list.map(m => {
            const w = m.players.find(p => p.id === m.winnerId);
            const md = MODES[m.modeId] || { icon: '🎯' };
            return `<button class="list-item" data-a="open" data-id="${m.id}">
              <span style="font-size:22px">${md.icon}</span>
              <span class="grow"><b>${U.esc(m.modeName)}</b> <span class="muted small">${U.esc(m.summary)}</span><br>
              <span class="small">${m.players.map(p => (m.winnerIds ? m.winnerIds.includes(p.id) : p.id === m.winnerId) && m.players.length > 1 ? `<b style="color:var(--amber)">${U.esc(p.name)}</b>` : U.esc(p.name)).join(' · ')}</span></span>
              <span class="muted small" style="text-align:right">${U.date(m.date).replace(' · ', '<br>')}</span>
            </button>`;
          }).join('') || '<div class="empty">Aucune partie terminée pour l\'instant.</div>'}
        </div>

        <div class="section-title">Sauvegarde des données</div>
        <div class="card">
          <p class="small muted" style="margin:0 0 12px">Les données sont enregistrées sur cet appareil. Exporte-les régulièrement pour les garder ou les transférer sur un autre appareil.</p>
          <div class="btn-row">
            <button class="btn" data-a="export">Exporter</button>
            <button class="btn" data-a="import">Importer</button>
          </div>
        </div>
      </div>`;
  },
  actions: {
    filter(el) {
      Screens.history.filter = el.dataset.v;
      App.render();
    },
    open: el => App.go('/result/' + el.dataset.id),
    export() {
      const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `kinesidart-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
    import() {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'application/json,.json';
      inp.onchange = async () => {
        const f = inp.files[0];
        if (!f) return;
        if (!(await UI.confirm('Remplacer les données ?', 'Les joueurs, parties et tournois de cet appareil seront remplacés par ceux du fichier.', 'Importer', true))) return;
        try {
          Store.importJSON(await f.text());
          UI.toast('Données importées');
          App.render();
        } catch (e) {
          UI.toast('Fichier invalide');
        }
      };
      inp.click();
    },
  },
};
