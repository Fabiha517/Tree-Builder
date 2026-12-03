// Automatic family-tree layout.
// Every family branch reserves the full width its descendants need, so branches can never overlap.
// Parents are centered over their children. A married-in person's own family becomes a separate
// branch placed right next to the family they married into.
// Spacing the user chose by dragging is remembered by "Tidy layout" (p.gx per person, S.rowGap per row).
export const CW = 124, CH = 114, PG = 24, UG = 38, GY = 210, PAD = 60;

export function layout(S) {
  const ids = Object.keys(S.people);
  if (!ids.length) return { pos: {}, top: {}, gen: {}, bounds: { x0: 0, y0: 0, w: 1, h: 1 } };
  const idx = {}, g = {}, P = {}, K = {}, M = {}, pos = {}, top = {};
  ids.forEach((i, n) => { idx[i] = n; g[i] = 0; P[i] = []; K[i] = []; M[i] = []; });
  S.par.forEach(([a, c]) => { if (K[a] && P[c]) { K[a].push(c); P[c].push(a); } });
  S.pt.forEach(([a, b]) => { if (M[a] && M[b]) { M[a].push(b); M[b].push(a); } });

  const gx = (i) => S.people[i].gx || 0;                       // remembered extra gap to the left neighbour
  const sk = (i) => (S.people[i].sx == null ? Infinity : S.people[i].sx);
  const byUser = (a, b) => (sk(a) === sk(b) ? idx[a] - idx[b] : sk(a) - sk(b));

  // generations: children are one below their parents, partners share a row
  for (let k = 0; k < ids.length + 2; k++) {
    let changed = false;
    S.par.forEach(([a, c]) => { if (g[c] < g[a] + 1) { g[c] = g[a] + 1; changed = true; } });
    S.pt.forEach(([a, b]) => {
      const m = Math.max(g[a], g[b]);
      if (g[a] < m || g[b] < m) { g[a] = g[b] = m; changed = true; }
    });
    if (!changed) break;
  }

  // units = a person plus their partners, kept side by side
  const seen = {}, units = [], uo = {};
  ids.forEach((i) => {
    if (seen[i]) return;
    const comp = [], q = [i];
    seen[i] = 1;
    while (q.length) {
      const x = q.shift();
      comp.push(x);
      M[x].forEach((y) => { if (!seen[y]) { seen[y] = 1; q.push(y); } });
    }
    comp.sort(byUser);
    const start = comp.find((x) => M[x].length < 2) || comp[0];
    const order = [], vis = {};
    (function walk(x) {
      vis[x] = 1; order.push(x);
      M[x].slice().sort(byUser).forEach((y) => { if (!vis[y]) walk(y); });
    })(start);
    comp.forEach((x) => { if (!vis[x]) order.push(x); });
    const u = { m: order, i: units.length, kids: [], others: [] };
    order.forEach((x) => { uo[x] = u; });
    units.push(u);
  });
  const ukey = (u) => Math.min(...u.m.map(sk));
  const bySort = (a, b) => (ukey(a) === ukey(b) ? a.i - b.i : ukey(a) - ukey(b));

  units.forEach((u) => { u.g = Math.max(...u.m.map((x) => g[x])); });
  // a top-level couple sits just above their children, not at the very top
  units.forEach((u) => {
    if (u.m.some((x) => P[x].length)) return;
    const kg = [].concat(...u.m.map((x) => K[x])).map((c) => g[c]);
    if (kg.length) u.g = Math.max(u.g, Math.min(...kg) - 1);
  });

  // each unit hangs under ONE parent unit (its "host"); any other parent unit is an in-law family
  units.forEach((cu) => {
    const pu = [...new Set([].concat(...cu.m.map((x) => P[x])).map((a) => uo[a]))].filter((p) => p !== cu);
    if (!pu.length) return;
    pu.sort((a, b) => b.g - a.g || a.i - b.i);
    pu[0].kids.push(cu);
    cu.host = pu[0];
    cu.others = pu.slice(1);
  });
  const rootOf = (u) => (u.host ? (u.root || (u.root = rootOf(u.host))) : u);
  const hasInl = (u) => (u.inl != null ? u.inl
    : (u.inl = u.others.some((o) => rootOf(o) !== rootOf(u)) || u.kids.some(hasInl)));

  // children of the same couple stay together; people with an in-law family go to the right-hand end
  const famKey = (u, cu) => {
    const ix = [].concat(...cu.m.map((x) => P[x])).map((a) => u.m.indexOf(a)).filter((i) => i >= 0).sort((a, b) => a - b);
    return ix.length ? ix[0] * 100 + ix[ix.length - 1] : 0;
  };
  units.forEach((u) => u.kids.sort((a, b) =>
    famKey(u, a) - famKey(u, b)
    || (hasInl(a) - hasInl(b))
    || (ukey(a) === ukey(b) ? 0 : ukey(a) - ukey(b))
    || a.i - b.i));
  // gap between two sibling branches (plus whatever the user chose), never below 16
  const gapAt = (u, n) => (n
    ? Math.max(16, (famKey(u, u.kids[n]) !== famKey(u, u.kids[n - 1]) ? UG * 2 : UG) + gx(u.kids[n].m[0]))
    : 0);
  const pgap = (u, j) => Math.max(8, PG + gx(u.m[j]));          // gap between partners

  // width of a branch = the larger of the couple and all their descendants side by side
  const ow = (u) => u.m.length * CW + u.m.slice(1).reduce((s, _, j) => s + pgap(u, j + 1), 0);
  const width = (u) => {
    if (u.W != null) return u.W;
    u.kw = u.kids.reduce((s, k, n) => s + width(k) + gapAt(u, n), 0);
    return (u.W = Math.max(ow(u), u.kw));
  };
  const put = (u, L) => {
    if (u.done) return;
    u.done = 1;
    u.x0 = L + (u.W - ow(u)) / 2;
    let x = L + (u.W - u.kw) / 2;
    u.kids.forEach((k, n) => { x += gapAt(u, n); put(k, x); x += k.W; });
  };

  // top-level branches; a branch is followed right away by the in-law branches linked to it
  const roots = units.filter((u) => !u.host).sort(bySort);
  const links = new Map(roots.map((r) => [r, []]));
  units.forEach((cu) => cu.others.forEach((o) => {
    const a = rootOf(cu), b = rootOf(o);
    if (a !== b) { links.get(a).push({ u: cu, to: b }); links.get(b).push({ u: o, to: a }); }
  }));
  let cur = 0, prevEnd = -Infinity;
  const placed = new Set();
  const placeRoot = (r) => {
    width(r);
    const start = Math.max(cur + gx(r.m[0]), prevEnd + 16);
    put(r, start);
    prevEnd = start + r.W;
    cur = prevEnd + UG * 2;
  };
  const place = (r) => {
    if (placed.has(r)) return;
    placed.add(r);
    placeRoot(r);
    links.get(r).slice().sort((a, b) => a.u.x0 - b.u.x0).forEach((l) => place(l.to));
  };
  roots.forEach(place);
  units.forEach((u) => { if (!u.done) placeRoot(u); });

  units.forEach((u) => {
    let x = u.x0;
    u.m.forEach((p, j) => { if (j) x += pgap(u, j); pos[p] = x + CW / 2; x += CW; });
  });

  // safety net: nothing in the same row may ever overlap
  const rows = {};
  ids.forEach((i) => (rows[uo[i].g] = rows[uo[i].g] || []).push(i));
  Object.values(rows).forEach((r) => {
    r.sort((a, b) => pos[a] - pos[b]);
    for (let k = 1; k < r.length; k++) {
      const u = uo[r[k]];
      const gap = u === uo[r[k - 1]] ? pgap(u, u.m.indexOf(r[k])) : 12;
      const min = pos[r[k - 1]] + CW + gap;
      if (pos[r[k]] < min) pos[r[k]] = min;
    }
  });

  // rows: spacing between generations, plus whatever the user chose (never below CH + 50)
  const gens = [...new Set(units.map((u) => u.g))].sort((a, b) => a - b);
  const rg = S.rowGap || {};
  const rowY = {};
  let y = PAD;
  gens.forEach((gv, gi) => { if (gi) y += Math.max(CH + 50, GY + (rg[gv] || 0)); rowY[gv] = y; });

  const mn = Math.min(...ids.map((i) => pos[i])) - CW / 2;
  const gen = {};
  ids.forEach((i) => {
    const p = S.people[i];
    gen[i] = uo[i].g;
    pos[i] += PAD - mn + (p.ox || 0);       // + whatever the user dragged
    top[i] = rowY[uo[i].g] + (p.oy || 0);
  });
  const xs = ids.map((i) => pos[i]), ys = ids.map((i) => top[i]);
  const x0 = Math.min(...xs) - CW / 2 - PAD, y0 = Math.min(...ys) - PAD;
  const bounds = { x0, y0, w: Math.max(...xs) + CW / 2 + PAD - x0, h: Math.max(...ys) + CH + PAD - y0 };
   // for each person: the chain of branches above them (first member of each unit, top to bottom)
  const anc = {};
  ids.forEach((i) => {
    const path = [];
    let u = uo[i];
    while (u && path.length < 200) { path.unshift(u.m[0]); u = u.host; }
    anc[i] = path;
  });
  return { pos, top, gen, anc, bounds };
}