import { layout, CW, CH } from '../layout.js';
import { connectorShapes } from '../components/Connectors.jsx';
import { nm, years } from './treeOps.js';
import { avatarClass } from './avatar.js';
import { cropMetrics } from './photoUpload.js';
import { buildMultiPagePdf } from './pdfFile.js';
import STR from '../strings.js';

const INK = '#302E29', MUTED = '#6B6860', BORDER = '#DDD7CC', LINE = '#76806C', PAPER = '#FBF9F4';
const AVATAR = { v0: ['#7F9075', '#5F6E57'], v1: ['#8E6E58', '#6B4F3D'], v2: ['#B08F4A', '#8F6A25'] };
const MARGIN = 40, HEAD = 70;
const HEAD_FONT = "'Fraunces', Georgia, serif";
const BODY_FONT = "'DM Sans', 'Noto Naskh Arabic', 'Segoe UI', system-ui, sans-serif";
const RTL = /[\u0590-\u08FF]/;

const PROF_W = 794, PROF_H = 1123, PROF_K = 2; // A4 at 96dpi, rendered at 2x
const PROF_PT_W = 595.28, PROF_PT_H = 841.89;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Names on cards wrap onto at most two lines, matching the card layout.
function wrapCardLines(ctx, text, maxW, maxLines) {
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

// Wraps full biography paragraphs without ever truncating words or lines.
export function wrapBioParagraphs(ctx, text, maxW) {
  const out = [];
  const rawLines = String(text || '').split(/\r?\n/);
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      out.push({ text: '', gap: true });
      continue;
    }
    const words = trimmed.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const candidate = cur ? cur + ' ' + w : w;
      if (ctx.measureText(candidate).width <= maxW) {
        cur = candidate;
      } else {
        if (cur) { out.push({ text: cur, gap: false }); cur = ''; }
        if (ctx.measureText(w).width <= maxW) {
          cur = w;
        } else {
          // Break overlong unbroken tokens character-by-character so nothing clips.
          let chunk = '';
          for (const ch of Array.from(w)) {
            if (chunk && ctx.measureText(chunk + ch).width > maxW) {
              out.push({ text: chunk, gap: false });
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          cur = chunk;
        }
      }
    }
    if (cur) out.push({ text: cur, gap: false });
  }
  return out;
}

function loadPhoto(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawAvatar(ctx, p, cx, cy, r, tree, photos) {
  const ph = !!p.ph;
  const name = nm(p, tree) || STR.noname;
  const img = !ph && photos && photos[p.id];
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const S = r * 2;
    const m = cropMetrics(img.naturalWidth, img.naturalHeight, p.photoCrop);
    const dw = m.coverW * S, dh = m.coverH * S;
    const dx = (cx - r) + (S - dw) / 2 + m.x * S;
    const dy = (cy - r) + (S - dh) / 2 + m.y * S;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return;
  }
  const v = ph ? null : AVATAR[avatarClass(p.id)] || AVATAR.v0;
  if (v) {
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, v[0]); g.addColorStop(1, v[1]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = '#F6EEDC';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ph ? MUTED : '#fff';
  ctx.font = `600 ${Math.round(r * 0.78)}px ${HEAD_FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr';
  ctx.fillText(Array.from(name.trim())[0] || '?', cx, cy + 0.5);
}

function drawCard(ctx, p, x, y, k, tree, photos) {
  const left = x - CW / 2;
  const ph = !!p.ph;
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

  // circular avatar at top center
  const name = nm(p, tree) || STR.noname;
  drawAvatar(ctx, p, x, y + 10 + 23, 23, tree, photos);

  // name and dates centered underneath (never full bio)
  const maxW = CW - 18;
  ctx.save();
  roundRect(ctx, left, y, CW, CH, 16);
  ctx.clip();
  ctx.font = `600 13px ${BODY_FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.direction = RTL.test(name) ? 'rtl' : 'ltr';
  const lines = wrapCardLines(ctx, name, maxW, 2);
  let ty = y + 10 + 46 + 6;
  ctx.fillStyle = ph ? MUTED : INK;
  lines.forEach((l) => { ctx.fillText(l, x, ty); ty += 15.5; });
  const yr = ph ? '' : years(p);
  if (yr) {
    ctx.font = `400 10.5px ${BODY_FONT}`;
    ctx.fillStyle = MUTED;
    ctx.direction = 'ltr';
    ctx.fillText(yr, x, ty + 1);
  }
  ctx.restore();
}

function measure(tree) {
  const L = layout(tree);
  const ids = Object.keys(tree.people);
  const xs = ids.map((i) => L.pos[i]), ys = ids.map((i) => L.top[i]);
  let x0 = Math.min(...xs) - CW / 2 - MARGIN;
  const y0 = Math.min(...ys) - MARGIN;
  let w = Math.ceil(Math.max(...xs) + CW / 2 + MARGIN - x0);
  if (w < 520) { x0 -= (520 - w) / 2; w = 520; }
  return { L, x0, y0, w, h: Math.ceil(Math.max(...ys) + CH + MARGIN - y0 + HEAD) };
}

function canvasToJpeg(canvas, quality = 0.92) {
  return new Promise((res) => canvas.toBlob(async (b) => {
    if (!b) return res(null);
    res({ jpeg: new Uint8Array(await b.arrayBuffer()), wPx: canvas.width, hPx: canvas.height });
  }, 'image/jpeg', quality));
}

// Part 1: draws the complete family tree onto a single appropriately scaled canvas.
async function renderTreePage(tree, m, k, photos, treeTitle) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(m.w * k);
  canvas.height = Math.floor(m.h * k);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(k, k);

  ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.direction = 'ltr';
  ctx.fillStyle = INK;
  ctx.font = `600 24px ${HEAD_FONT}`;
  ctx.fillText(treeTitle, MARGIN, 22);
  const tw = ctx.measureText(treeTitle).width;
  ctx.fillStyle = MUTED;
  ctx.font = `400 13px ${BODY_FONT}`;
  ctx.fillText(new Date().toLocaleDateString(), MARGIN + tw + 14, 30);

  const pos = {}, top = {};
  Object.keys(tree.people).forEach((i) => { pos[i] = m.L.pos[i] - m.x0; top[i] = m.L.top[i] - m.y0 + HEAD; });

  const { paths, dots } = connectorShapes(tree, pos, top);
  ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  paths.forEach((d) => { if (d) ctx.stroke(new Path2D(d)); });
  ctx.fillStyle = LINE;
  dots.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); });
  Object.values(tree.people).forEach((p) => drawCard(ctx, p, pos[p.id], top[p.id], k, tree, photos));

  const out = await canvasToJpeg(canvas, 0.92);
  if (!out) return null;
  const fit = Math.min(1, 19000 / m.w, 19000 / m.h);
  return { ...out, wPt: m.w * fit * 0.75, hPt: m.h * fit * 0.75 };
}

function initProfilePage(treeTitle, personName, continued) {
  const canvas = document.createElement('canvas');
  canvas.width = PROF_W * PROF_K;
  canvas.height = PROF_H * PROF_K;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(PROF_K, PROF_K);

  ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.direction = 'ltr';
  ctx.fillStyle = MUTED;
  ctx.font = `600 12px ${BODY_FONT}`;
  const headerText = continued ? `${treeTitle}  ·  ${personName} (continued)` : `${treeTitle}  ·  ${STR.bioPreview}`;
  ctx.fillText(headerText, 56, 44);
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(56, 68); ctx.lineTo(PROF_W - 56, 68); ctx.stroke();
  return { canvas, ctx };
}

// Part 2: renders one or more A4 profile pages per person who has a non-empty biography.
async function renderProfilePages(tree, bioPeople, photos, treeTitle) {
  const pages = [];
  const marginX = 56;
  const maxW = PROF_W - marginX * 2;
  const lineH = 24;
  const bottomLimit = PROF_H - 64;

  for (const p of bioPeople) {
    const name = nm(p, tree) || STR.noname;
    const yr = years(p);
    let { canvas, ctx } = initProfilePage(treeTitle, name, false);

    // Profile header with circular avatar, name, and dates
    drawAvatar(ctx, p, marginX + 38, 92 + 38, 38, tree, photos);
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.direction = RTL.test(name) ? 'rtl' : 'ltr';
    ctx.fillStyle = INK;
    ctx.font = `600 24px ${HEAD_FONT}`;
    ctx.fillText(name, marginX + 94, yr ? 102 : 114, maxW - 94);
    if (yr) {
      ctx.direction = 'ltr';
      ctx.fillStyle = MUTED;
      ctx.font = `400 14px ${BODY_FONT}`;
      ctx.fillText(yr, marginX + 94, 134);
    }

    ctx.strokeStyle = BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(marginX, 188); ctx.lineTo(PROF_W - marginX, 188); ctx.stroke();

    // Complete wrapped biography text across pages as needed
    const isRtl = RTL.test(p.bio);
    ctx.font = `400 15px ${BODY_FONT}`;
    const lines = wrapBioParagraphs(ctx, p.bio.trim(), maxW);
    let y = 212;

    const flushPage = async () => {
      const out = await canvasToJpeg(canvas, 0.9);
      if (out) pages.push({ ...out, wPt: PROF_PT_W, hPt: PROF_PT_H });
    };

    for (const line of lines) {
      if (line.gap) {
        y += lineH * 0.55;
        continue;
      }
      if (y + lineH > bottomLimit) {
        await flushPage();
        ({ canvas, ctx } = initProfilePage(treeTitle, name, true));
        ctx.font = `400 15px ${BODY_FONT}`;
        y = 92;
      }
      ctx.fillStyle = INK;
      ctx.textBaseline = 'top';
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText(line.text, isRtl ? PROF_W - marginX : marginX, y);
      y += lineH;
    }

    await flushPage();
  }
  return pages;
}

function pdfFilename(title) {
  const slug = String(title || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (slug || 'family-tree') + '.pdf';
}

// Exports Part 1 (tree diagram) + Part 2 (individual biography profiles) as a client-side PDF download.
export async function downloadTreePdf(tree, treeTitle = 'Family Tree') {
  if (!Object.keys(tree.people).length) throw new Error('empty');
  const title = String(treeTitle || tree.name || 'Family Tree').trim() || 'Family Tree';
  try { await document.fonts.ready; } catch { /* draw anyway */ }

  const photos = {};
  await Promise.all(
    Object.values(tree.people).map(async (p) => {
      if (!p.ph && p.photo) photos[p.id] = await loadPhoto(p.photo);
    })
  );

  const m = measure(tree);
  let k = Math.min(3, 16000 / m.w, 16000 / m.h, Math.sqrt(120e6 / (m.w * m.h)));
  let treePage = null;
  for (let tries = 0; tries < 4 && !treePage; tries++, k *= 0.7) {
    treePage = await renderTreePage(tree, m, k, photos, title);
  }
  if (!treePage) throw new Error('too large');

  const bioPeople = Object.values(tree.people).filter((p) => !p.ph && (p.bio || '').trim());
  const profilePages = bioPeople.length ? await renderProfilePages(tree, bioPeople, photos, title) : [];
  const pdf = buildMultiPagePdf([treePage, ...profilePages], title);

  const url = URL.createObjectURL(pdf);
  const a = document.createElement('a');
  a.href = url; a.download = pdfFilename(title);
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
