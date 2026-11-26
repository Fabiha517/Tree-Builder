import { layout, CW, CH } from '../layout.js';
import { connectorShapes } from '../components/Connectors.jsx';
import { nm, years } from './treeOps.js';
import { avatarClass } from './avatar.js';
import { buildPdf } from './pdfFile.js';
import STR from '../strings.js';

const INK = '#302E29', MUTED = '#6B6860', BORDER = '#DDD7CC', LINE = '#76806C', PAPER = '#FBF9F4';
const AVATAR = { v0: ['#7F9075', '#5F6E57'], v1: ['#8E6E58', '#6B4F3D'], v2: ['#B08F4A', '#8F6A25'] };
const MARGIN = 40, HEAD = 70;
const HEAD_FONT = "'Fraunces', Georgia, serif";
const BODY_FONT = "'DM Sans', 'Noto Naskh Arabic', 'Segoe UI', system-ui, sans-serif";
const RTL = /[\u0590-\u08FF]/;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Names wrap onto at most two lines, the same as on the cards.
function wrap(ctx, text, maxW, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  words.forEach((w) => {
    const t = cur ? cur + ' ' + w : w;
    if (!cur || ctx.measureText(t).width <= maxW) cur = t; else { lines.push(cur); cur = w; }
  });
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let l = lines[maxLines - 1];
    while (l.length > 1 && ctx.measureText(l + '…').width > maxW) l = l.slice(0, -1);
    lines[maxLines - 1] = l + '…';
  }
  return lines;
}

function drawCard(ctx, p, x, y, k) {
  const left = x - CW / 2;
  const ph = !!p.ph;
  // card body with a soft shadow
  ctx.save();
  ctx.shadowColor = 'rgba(48,46,41,.2)';
  ctx.shadowBlur = 8 * k;
  ctx.shadowOffsetY = 2 * k;
  ctx.fillStyle = ph ? 'rgba(255,255,255,.8)' : '#fff';
  roundRect(ctx, left, y, CW, CH, 16);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 1;
  ctx.strokeStyle = ph ? '#D9C6A5' : BORDER;
  if (ph) ctx.setLineDash([4, 3]);
  roundRect(ctx, left + 0.5, y + 0.5, CW - 1, CH - 1, 16);
  ctx.stroke();
  ctx.setLineDash([]);

  // avatar
  const name = nm(p) || STR.noname;
  const cx = left + 12 + 16, cy = y + CH / 2;
  const v = ph ? null : AVATAR[avatarClass(p.id)] || AVATAR.v0;
  if (v) {
    const g = ctx.createLinearGradient(cx - 16, cy - 16, cx + 16, cy + 16);
    g.addColorStop(0, v[0]); g.addColorStop(1, v[1]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = '#F6EEDC';
  ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ph ? MUTED : '#fff';
  ctx.font = `600 15px ${HEAD_FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr';
  ctx.fillText(Array.from(name.trim())[0] || '?', cx, cy + 0.5);

  // name (up to two lines) and years
  const tx = left + 12 + 32 + 10, maxW = CW - (tx - left) - 10;
  ctx.save();
  roundRect(ctx, left, y, CW, CH, 16);
  ctx.clip();
  ctx.font = `600 14px ${BODY_FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.direction = RTL.test(name) ? 'rtl' : 'ltr';
  const lines = wrap(ctx, name, maxW, 2);
  const yr = ph ? '' : years(p);
  const block = lines.length * 17 + (yr ? 14 : 0);
  let ty = y + (CH - block) / 2;
  ctx.fillStyle = ph ? MUTED : INK;
  lines.forEach((l) => { ctx.fillText(l, tx, ty); ty += 17; });
  if (yr) {
    ctx.font = `400 11.5px ${BODY_FONT}`;
    ctx.fillStyle = MUTED;
    ctx.direction = 'ltr';
    ctx.fillText(yr, tx, ty + 1);
  }
  ctx.restore();
}

function measure(tree) {
  const L = layout(tree);
  const ids = Object.keys(tree.people);
  const xs = ids.map((i) => L.pos[i]), ys = ids.map((i) => L.top[i]);
  const x0 = Math.min(...xs) - CW / 2 - MARGIN, y0 = Math.min(...ys) - MARGIN;
  return { L, x0, y0, w: Math.ceil(Math.max(...xs) + CW / 2 + MARGIN - x0), h: Math.ceil(Math.max(...ys) + CH + MARGIN - y0 + HEAD) };
}

// Draws everything at k pixels per CSS pixel. Returns a JPEG blob, or null if the browser refuses the size.
function render(tree, m, k) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(m.w * k);
  canvas.height = Math.floor(m.h * k);
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(k, k);

  // title and date
  ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.direction = 'ltr';
  ctx.fillStyle = INK;
  ctx.font = `600 24px ${HEAD_FONT}`;
  ctx.fillText(STR.title, MARGIN, 22);
  const tw = ctx.measureText(STR.title).width;
  ctx.fillStyle = MUTED;
  ctx.font = `400 13px ${BODY_FONT}`;
  ctx.fillText(new Date().toLocaleDateString(), MARGIN + tw + 14, 30);

  const pos = {}, top = {};
  Object.keys(tree.people).forEach((i) => { pos[i] = m.L.pos[i] - m.x0; top[i] = m.L.top[i] - m.y0 + HEAD; });

  // lines first, then the cards on top
  const { paths, dots } = connectorShapes(tree, pos, top);
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  paths.forEach((d) => ctx.stroke(new Path2D(d)));
  ctx.fillStyle = LINE;
  dots.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); });
  Object.values(tree.people).forEach((p) => drawCard(ctx, p, pos[p.id], top[p.id], k));

  return new Promise((res) => canvas.toBlob((b) => res(b ? { blob: b, w: canvas.width, h: canvas.height } : null), 'image/jpeg', 0.92));
}

// The tree is drawn on one page sized to fit it, then saved as a normal file download.
export async function downloadTreePdf(tree, filename = 'family-tree.pdf') {
  if (!Object.keys(tree.people).length) throw new Error('empty');
  try { await document.fonts.ready; } catch { /* draw anyway */ }
  const m = measure(tree);

  // sharpness: up to 3 pixels per CSS pixel, less for huge trees so the browser can still draw it
  let k = Math.min(3, 16000 / m.w, 16000 / m.h, Math.sqrt(120e6 / (m.w * m.h)));
  let out = null;
  for (let tries = 0; tries < 4 && !out; tries++, k *= 0.7) out = await render(tree, m, k);
  if (!out) throw new Error('too large');

  const jpeg = new Uint8Array(await out.blob.arrayBuffer());
  const fit = Math.min(1, 19000 / m.w, 19000 / m.h);           // PDF pages stop at about 200 inches
  const pdf = buildPdf(jpeg, out.w, out.h, m.w * fit * 0.75, m.h * fit * 0.75);

  const url = URL.createObjectURL(pdf);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
