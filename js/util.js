// Petites fonctions utilitaires partagées
const U = {
  uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  clone(o) {
    return JSON.parse(JSON.stringify(o));
  },
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },
  round1(n) {
    return Math.round(n * 10) / 10;
  },
  avg3(points, darts) {
    return darts ? (points / darts * 3).toFixed(1) : '–';
  },
  pct(a, b) {
    return b ? Math.round(a / b * 100) + ' %' : '–';
  },
  date(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) + ' · ' +
      d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  },
  // Une fléchette = { s: secteur (0 = raté, 1-20, 25 = bull), m: multiplicateur 1|2|3 }
  dartValue(d) {
    return d.s * d.m;
  },
  dartLabel(d) {
    if (!d) return '';
    if (d.s === 0) return '–';
    if (d.s === 25) return d.m === 2 ? 'BULL' : '25';
    return (d.m === 3 ? 'T' : d.m === 2 ? 'D' : '') + d.s;
  },
  initials(name) {
    return String(name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  },
  // Palette vive de la charte (couleurs des joueurs et des cartes)
  COLORS: ['#1f5fe0', '#ff5a3c', '#ff9f1c', '#9b5cf6', '#1fbf75', '#14b8d4', '#f0508c', '#ffd23f', '#5b6b8c', '#e8ecf4'],
  // Couleur du texte lisible sur un fond donné
  ink(hex) {
    const n = parseInt(String(hex || '#888').slice(1), 16);
    const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 165 ? '#0b1222' : '#ffffff';
  },
};
