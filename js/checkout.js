// Suggestions de finish (checkout) pour les jeux X01
const Checkout = (() => {
  // Doubles préférés pour finir, du plus confortable au moins confortable
  const PREF_DOUBLES = [20, 16, 18, 12, 10, 8, 14, 6, 4, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1];
  // Premières fléchettes « de score » préférées pour un finish en 3
  const FIRST = [];
  for (let s = 20; s >= 1; s--) FIRST.push({ s, m: 3 });
  FIRST.push({ s: 25, m: 2 }, { s: 25, m: 1 });
  for (let s = 20; s >= 1; s--) FIRST.push({ s, m: 1 });

  // Façon la plus simple de marquer x points avec une fléchette
  function easiest(x) {
    if (x < 1) return null;
    if (x <= 20) return { s: x, m: 1 };
    if (x === 25) return { s: 25, m: 1 };
    if (x === 50) return { s: 25, m: 2 };
    if (x % 3 === 0 && x <= 60) return { s: x / 3, m: 3 };
    if (x % 2 === 0 && x <= 40) return { s: x / 2, m: 2 };
    return null;
  }
  function finishers(mode) {
    const d = PREF_DOUBLES.map(s => ({ s, m: 2 })).concat({ s: 25, m: 2 });
    if (mode === 'double') return d;
    const t = [];
    for (let s = 20; s >= 1; s--) t.push({ s, m: 3 });
    if (mode === 'master') return d.concat(t);
    return [...Array(20)].map((_, i) => ({ s: 20 - i, m: 1 })).concat(t, d, { s: 25, m: 1 });
  }
  const v = d => d.s * d.m;

  // Difficulté estimée d'une fléchette de préparation
  function cost(d) {
    if (d.s === 25) return d.m === 2 ? 3 : 2.5;
    if (d.m === 1) return 1;
    if (d.m === 3) return 2 + (20 - d.s) * 0.05;
    return 2.5;
  }
  function two(rest, fins) {
    let best = null, bestCost = Infinity;
    fins.forEach((f, k) => {
      const a = easiest(rest - v(f));
      if (!a) return;
      const c = cost(a) + k * 0.05;
      if (c < bestCost) { bestCost = c; best = [a, f]; }
    });
    return best;
  }

  const cache = {};
  function suggest(rest, dartsLeft = 3, mode = 'double') {
    const key = rest + '|' + dartsLeft + '|' + mode;
    if (key in cache) return cache[key];
    let res = null;
    const fins = finishers(mode);
    if (rest > 0 && rest <= 180) {
      const one = fins.find(f => v(f) === rest);
      if (one) res = [one];
      if (!res && dartsLeft >= 2) res = two(rest, fins);
      if (!res && dartsLeft >= 3) {
        for (const a of FIRST) {
          if (v(a) >= rest) continue;
          const r = two(rest - v(a), fins);
          if (r) { res = [a, ...r]; break; }
        }
      }
    }
    cache[key] = res;
    return res;
  }

  return {
    suggest,
    label(route) {
      return route ? route.map(U.dartLabel).join(' · ') : '';
    },
  };
})();
