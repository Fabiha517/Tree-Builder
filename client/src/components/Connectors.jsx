import { CW, CH } from '../layout.js';
import { parents } from '../lib/treeOps.js';

// Children who share the same parents share one connector.
function groupByParents(tree) {
  const map = {};
  Object.keys(tree.people).forEach((c) => {
    const ps = parents(tree, c).filter((a) => tree.people[a]);
    if (!ps.length) return;
    const key = ps.slice().sort().join('|');
    (map[key] = map[key] || { ps, cs: [] }).cs.push(c);
  });
  return Object.values(map);
}

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// A dot only where three or more lines really meet. Corners and line ends get none.
function junctions(segs) {
  const e = 0.01, pts = new Map();
  segs.forEach(([a, b, c, d]) => { pts.set(a + ',' + b, [a, b]); pts.set(c + ',' + d, [c, d]); });
  return [...pts.values()].filter(([x, y]) => {
    let arms = 0;
    segs.forEach(([x1, y1, x2, y2]) => {
      const inside = x >= Math.min(x1, x2) - e && x <= Math.max(x1, x2) + e && y >= Math.min(y1, y2) - e && y <= Math.max(y1, y2) + e;
      if (!inside) return;
      const atEnd = (Math.abs(x - x1) < e && Math.abs(y - y1) < e) || (Math.abs(x - x2) < e && Math.abs(y - y2) < e);
      arms += atEnd ? 1 : 2;        // a line passing straight through counts as two arms
    });
    return arms >= 3;
  });
}

const PARTNER_OFFSET = 3;

// Always draws two parallel lines between partner cards regardless of relative position or distance.
function partnerPath(a, b, pos, top) {
  const D = PARTNER_OFFSET;
  const x1 = pos[a] + CW / 2, x2 = pos[b] - CW / 2;
  const y1 = top[a] + CH / 2, y2 = top[b] + CH / 2;

  // Same row with horizontal gap
  if (Math.abs(y1 - y2) < 2 && x2 > x1) {
    return `M${x1} ${y1 - D}H${x2}M${x1} ${y1 + D}H${x2}`;
  }

  // Enough horizontal gap for a stepped H-V-H connector
  if (x2 - x1 >= 16) {
    const m = (x1 + x2) / 2;
    const s = y2 > y1 ? 1 : -1;
    return `M${x1} ${y1 - D}H${m + s * D}V${y2 - D}H${x2}M${x1} ${y1 + D}H${m - s * D}V${y2 + D}H${x2}`;
  }

  const up = top[a] < top[b];
  const ya = up ? top[a] + CH : top[a];
  const yb = up ? top[b] : top[b] + CH;
  const clear = up ? yb - ya : ya - yb;

  // Vertical clearance between facing top/bottom edges: V-H-V connector
  if (clear >= 2 * D + 2) {
    if (Math.abs(pos[b] - pos[a]) < 0.5) {
      return `M${pos[a] - D} ${ya}V${yb}M${pos[a] + D} ${ya}V${yb}`;
    }
    const m = (ya + yb) / 2;
    const v = up ? 1 : -1;
    return `M${pos[a] - D} ${ya}V${m + v * D}H${pos[b] - D}V${yb}M${pos[a] + D} ${ya}V${m - v * D}H${pos[b] + D}V${yb}`;
  }

  // Narrow horizontal gap (8..15px) without vertical clearance: H-V-H still fits cleanly
  if (x2 - x1 >= 2 * D + 2) {
    const m = (x1 + x2) / 2;
    const s = y2 >= y1 ? 1 : -1;
    return `M${x1} ${y1 - D}H${m + s * D}V${y2 - D}H${x2}M${x1} ${y1 + D}H${m - s * D}V${y2 + D}H${x2}`;
  }

  // Cards overlap or nearly touch in both axes: route cleanly outside both cards
  if (pos[b] - pos[a] >= CW / 2 + D + 2) {
    const yTop = Math.min(top[a], top[b]) - 14;
    return `M${pos[a] - D} ${top[a]}V${yTop - D}H${pos[b] + D}V${top[b]}M${pos[a] + D} ${top[a]}V${yTop + D}H${pos[b] - D}V${top[b]}`;
  }

  const ax = pos[a] - CW / 2, bxR = pos[b] + CW / 2;
  const xLeft = ax - 14, xRight = bxR + 14, yTop = Math.min(top[a], top[b]) - 14;
  return `M${ax} ${y1 + D}H${xLeft - D}V${yTop - D}H${xRight + D}V${y2 + D}H${bxR}`
    + `M${ax} ${y1 - D}H${xLeft + D}V${yTop + D}H${xRight - D}V${y2 - D}H${bxR}`;
}

// All the line geometry: SVG path strings plus the junction dots. Used by the screen and by the PDF.
export function connectorShapes(tree, pos, top) {
  const gs = groupByParents(tree).sort((a, b) => mean(a.cs.map((c) => pos[c])) - mean(b.cs.map((c) => pos[c])));
  const total = {}, used = {};
  gs.forEach(({ ps }) => ps.forEach((p) => { total[p] = (total[p] || 0) + 1; }));

  const G = gs.map(({ ps, cs }) => {
    const drops = ps.map((p) => {
      const j = used[p] || 0;
      used[p] = j + 1;
      return pos[p] + (j - (total[p] - 1) / 2) * 24;   // one separate line per family for a parent in several
    });
    const pb = Math.max(...ps.map((p) => top[p] + CH));
    const ct = Math.min(...cs.map((c) => top[c]));
    const lo = Math.min(...drops), hi = Math.max(...drops), mx = (lo + hi) / 2, cx = cs.map((c) => pos[c]);
    return { ps, cs, drops, pb, ct, lo, hi, mx, cx, lane: 0,
      x0: Math.min(lo, mx, ...cx) - 30, x1: Math.max(hi, mx, ...cx) + 30 };
  });

  // families whose lines would share space get different bar heights
  const placed = [];
  [...G].sort((a, b) => a.x0 - b.x0).forEach((g) => {
    let l = 0;
    while (placed.some((o) => o.lane === l && o.x0 < g.x1 && g.x0 < o.x1 && o.pb < g.ct && g.pb < o.ct)) l++;
    g.lane = l;
    placed.push(g);
  });

  const paths = [], dots = [];

  tree.pt.forEach((l) => {
    if (pos[l[0]] == null || pos[l[1]] == null) return;
    const [a, b] = pos[l[0]] <= pos[l[1]] ? l : [l[1], l[0]];
    paths.push(partnerPath(a, b, pos, top));
  });

  G.forEach((g) => {
    const gap = g.ct - g.pb;
    const segs = [];
    const add = (x1, y1, x2, y2) => { if (Math.abs(x1 - x2) > 0.01 || Math.abs(y1 - y2) > 0.01) segs.push([x1, y1, x2, y2]); };
    let by, cy;
    if (gap < 12) { by = cy = g.pb + Math.max(gap, 0) / 2; }
    else {
      const off = gap >= 24 ? Math.min(g.lane * 14, gap * 0.25) : 0;
      by = g.pb + Math.min(gap * 0.18, 30) + off;
      cy = g.ct - Math.min(gap * 0.18, 30) - off;
    }
    g.ps.forEach((p, k) => add(g.drops[k], top[p] + CH, g.drops[k], by));
    add(g.lo, by, g.hi, by);
    add(g.mx, by, g.mx, cy);
    add(Math.min(g.mx, ...g.cx), cy, Math.max(g.mx, ...g.cx), cy);
    g.cs.forEach((c) => add(pos[c], cy, pos[c], top[c]));
    paths.push(segs.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join(''));
    junctions(segs).forEach((p) => dots.push(p));
  });

  return { paths, dots };
}

export default function Connectors({ tree, pos, top }) {
  const { paths, dots } = connectorShapes(tree, pos, top);
  return (
    <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width="1" height="1"
         fill="none" stroke="var(--ln)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {paths.map((d, i) => <path key={i} d={d} />)}
      {dots.map(([x, y], i) => <circle key={'d' + i} cx={x} cy={y} r="3.5" fill="var(--ln)" stroke="none" />)}
    </svg>
  );
}
