// Pure tree operations. Each "add/remove" function edits a draft copy passed in as `d`.
import STR from '../strings.js';
import { layout, CW, CH, GY, PAD } from '../layout.js';
export const empty = () => ({ people: {}, par: [], pt: [] });
export const parents = (d, id) => d.par.filter((l) => l[1] === id).map((l) => l[0]);
export const children = (d, id) => d.par.filter((l) => l[0] === id).map((l) => l[1]);
export const mates = (d, id) => d.pt.filter((l) => l.includes(id)).map((l) => (l[0] === id ? l[1] : l[0]));
export function nm(p, d) {
  if (!p) return '';
  if (!p.ph) return p.n;
  if (d) {
    const c = children(d, p.id).map((cid) => d.people[cid]).find((cp) => cp && !cp.ph && cp.n);
    if (c) {
      if (p.g === 'f') return STR.motherOf(c.n);
      if (p.g === 'm') return STR.fatherOf(c.n);
    }
  }
  return STR.unk;
}
export const years = (p) =>
  p.b && p.d ? `${p.b} – ${p.d}` : p.b ? STR.yb(p.b) : p.d ? STR.yd(p.d) : '';

export function newPerson(d, o) {
  const id = 'p' + Math.random().toString(36).slice(2, 9);
  d.people[id] = { id, n: '', b: '', d: '', g: '', ph: 0, ...o };
  return id;
}

// Generates missing Mother/Father placeholder parent cards for a person without duplicating existing parents.
export function addParents(d, id) {
  if (!d.people[id]) return id;
  const existing = parents(d, id).filter((a) => d.people[a]);
  if (existing.length >= 2) return id;

  if (existing.length === 0) {
    const m = newPerson(d, { ph: 1, g: 'f' });
    const f = newPerson(d, { ph: 1, g: 'm' });
    d.par.push([m, id], [f, id]);
    d.pt.push([m, f]);
    return id;
  }

  const o = existing[0];
  const og = d.people[o].g;
  const missingG = og === 'f' ? 'm' : og === 'm' ? 'f' : '';
  const p = newPerson(d, { ph: 1, g: missingG });
  d.par.push([p, id]);
  if (!d.pt.some((l) => l.includes(p) && l.includes(o))) d.pt.push([o, p]);
  return id;
}

export function addSibling(d, id, n, b) {
  let ps = parents(d, id);
  if (!ps.length) {
    const m = newPerson(d, { ph: 1, g: 'f' });
    const f = newPerson(d, { ph: 1, g: 'm' });
    d.par.push([m, id], [f, id]);
    d.pt.push([m, f]);
    ps = [m, f];
  }
  const c = newPerson(d, { n, b });
  ps.forEach((a) => d.par.push([a, c]));
  return c;
}

export function addChild(d, id, withId, n, b) {
  const c = newPerson(d, { n, b });
  d.par.push([id, c]);
  let other = withId;
  if (!other && !d.people[id].ph) {
    other = mates(d, id).find((m) => d.people[m] && d.people[m].ph);
    if (!other) {
      other = newPerson(d, { ph: 1, g: d.people[id].g === 'm' ? 'f' : d.people[id].g === 'f' ? 'm' : '' });
      d.pt.push([id, other]);
    }
  }
  if (other) d.par.push([other, c]);
  return c;
}

export function addPartner(d, id, n, b, g, kids = []) {
  const a = newPerson(d, { n, b, g });
  d.pt.push([id, a]);
  kids.forEach((c) => {
    parents(d, c).forEach((p) => {
      if (d.people[p] && d.people[p].ph) d.par = d.par.filter((l) => !(l[0] === p && l[1] === c));
    });
    if (!d.par.some((l) => l[0] === a && l[1] === c)) d.par.push([a, c]);
  });
  if (d.people[id].ph) {
    children(d, id).forEach((c) => { if (!d.par.some((l) => l[0] === a && l[1] === c)) d.par.push([a, c]); });
  }
  dropOrphanPlaceholders(d);
  return a;
}

export function removePerson(d, id) {
  delete d.people[id];
  d.par = d.par.filter((l) => !l.includes(id));
  d.pt = d.pt.filter((l) => !l.includes(id));
  Object.keys(d.people).forEach((i) => {
    if (d.people[i] && d.people[i].ph && !d.par.some((l) => l[0] === i)) removePerson(d, i);
  });
}

export function movePerson(d, id, dx, dy) {
  const p = d.people[id];
  p.ox = Math.round((p.ox || 0) + dx);
  p.oy = Math.round((p.oy || 0) + dy);
  return id;
}

// Tidy: keep every card exactly where the user put it. Only push apart cards that overlap.
// Tidy: keep the user's distances. Cards that are almost level go on one exact line.
// A card placed clearly higher or lower keeps its height, and its lines get joints (see Connectors).
const SNAP = 28;

export function tidy(d) {
  const L1 = layout(d);
  const ids = Object.keys(d.people);
  if (!ids.length) return;
  const x = {}, y = {}, rows = {};
  ids.forEach((i) => { x[i] = L1.pos[i]; y[i] = L1.top[i]; (rows[L1.gen[i]] = rows[L1.gen[i]] || []).push(i); });
  const gens = Object.keys(rows).map(Number).sort((a, b) => a - b);

  // 1. straighten: group cards whose heights differ only a little, and put each group on one exact line
  const base = {};
  gens.forEach((gv) => {
    const r = rows[gv].slice().sort((a, b) => y[a] - y[b]);
    const groups = [];
    r.forEach((i) => {
      const g = groups[groups.length - 1];
      if (g && y[i] - y[g[g.length - 1]] <= SNAP) g.push(i); else groups.push([i]);
    });
    groups.forEach((g) => {
      const m = Math.round(g.reduce((s, i) => s + y[i], 0) / g.length);
      g.forEach((i) => { y[i] = m; });
    });
    const main = groups.reduce((b, g) => (g.length > b.length ? g : b), groups[0]);
    base[gv] = y[main[0]];              // the row's main line
  });

  // 2. rows never closer than a card plus some space
  let prev = null;
  gens.forEach((gv) => {
    if (prev != null && base[gv] < base[prev] + CH + 50) {
      const push = base[prev] + CH + 50 - base[gv];
      rows[gv].forEach((i) => { y[i] += push; });
      base[gv] += push;
    }
    prev = gv;
  });

  // 3. the top row starts at the usual place; the spacing between rows is remembered
  const ty = PAD - base[gens[0]];
  ids.forEach((i) => { y[i] += ty; });
  gens.forEach((gv) => { base[gv] += ty; });
  d.rowGap = {};
  gens.forEach((gv, k) => { if (k) d.rowGap[gv] = Math.round(base[gv] - base[gens[k - 1]] - GY); });

  // 4. keep the user's sideways spacing; only push apart cards that would touch
  const order = ids.slice().sort((a, b) => x[a] - x[b]);
  order.forEach((b, k) => {
    for (let j = 0; j < k; j++) {
      const a = order[j];
      if (Math.abs(y[a] - y[b]) < CH + 10 && x[b] < x[a] + CW + 16) x[b] = x[a] + CW + 16;
    }
  });

  // 5. remember the result: left-to-right order, plus each card's offset from the automatic layout
  ids.forEach((i) => {
    const p = d.people[i];
    p.sx = Math.round(x[i]);
    delete p.ox; delete p.oy; delete p.gx;
  });
  const L0 = layout(d);
  ids.forEach((i) => {
    d.people[i].ox = Math.round(x[i] - L0.pos[i]);
    d.people[i].oy = Math.round(y[i] - L0.top[i]);
  });
}

export function linkParent(d, childId, parentId) {
  const real = parents(d, childId).filter((p) => d.people[p] && !d.people[p].ph);
  if (real.length >= 2) return childId;          // never more than two real parents
  parents(d, childId).forEach((p) => {
    if (d.people[p] && d.people[p].ph) d.par = d.par.filter((l) => !(l[0] === p && l[1] === childId));
  });
  if (!d.par.some((l) => l[0] === parentId && l[1] === childId)) d.par.push([parentId, childId]);
  dropOrphanPlaceholders(d);
  return childId;
}

// partners of this child's only parent who are not yet linked as a parent
export function coParentCandidates(d, childId) {
  const real = parents(d, childId).filter((p) => d.people[p] && !d.people[p].ph);
  if (real.length >= 2) return [];
  const out = [];
  real.forEach((p) => {
    mates(d, p).forEach((m) => {
      if (d.people[m] && !d.people[m].ph && !real.includes(m) && !out.includes(m)) out.push(m);
    });
  });
  return out;
}


export function dropOrphanPlaceholders(d) {
  Object.keys(d.people).forEach((i) => {
    if (d.people[i] && d.people[i].ph && !d.par.some((l) => l[0] === i)) removePerson(d, i);
  });
}

// is `anc` an ancestor of `id`?
export function isAncestor(d, anc, id) {
  const seen = {};
  const stack = [...parents(d, id)];
  while (stack.length) {
    const x = stack.pop();
    if (x === anc) return true;
    if (seen[x]) continue;
    seen[x] = 1;
    stack.push(...parents(d, x));
  }
  return false;
}

// kind "parent": a is a parent of b. kind "partner": a and b are partners.
// Returns '' when the link is fine, otherwise a key for the reason.
export function linkProblem(d, kind, a, b) {
  if (a === b) return 'self';
  const partners = d.pt.some((l) => l.includes(a) && l.includes(b));
  if (kind === 'partner') {
    if (partners) return 'dup';
    if (isAncestor(d, a, b) || isAncestor(d, b, a)) return 'kin';
    return '';
  }
  if (d.par.some((l) => l[0] === a && l[1] === b)) return 'dup';
  if (partners) return 'kin';
  const real = parents(d, b).filter((p) => !(d.people[p] && d.people[p].ph));
  if (real.length >= 2) return 'two';
  if (isAncestor(d, b, a)) return 'cycle';
  return '';
}

export function connectPartner(d, a, b) {
  d.pt.push([a, b]);
  return a;
}

export function connectionsOf(d, id) {
  return [
    ...parents(d, id).map((o) => ({ key: 'par:' + o, other: o })),
    ...children(d, id).map((o) => ({ key: 'chi:' + o, other: o })),
    ...mates(d, id).map((o) => ({ key: 'mat:' + o, other: o })),
  ].filter((c) => d.people[c.other]);
}

export function disconnect(d, key, id) {
  const [kind, other] = key.split(':');
  if (kind === 'par') d.par = d.par.filter((l) => !(l[0] === other && l[1] === id));
  if (kind === 'chi') d.par = d.par.filter((l) => !(l[0] === id && l[1] === other));
  if (kind === 'mat') d.pt = d.pt.filter((l) => !(l.includes(id) && l.includes(other)));
  dropOrphanPlaceholders(d);
  return id;
}