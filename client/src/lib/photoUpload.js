const MAX_DIM = 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const DEFAULT_CROP = { x: 0, y: 0, z: 1 };

export function normalizeCrop(crop) {
  if (!crop || typeof crop !== 'object') return { ...DEFAULT_CROP };
  const z = Math.min(4, Math.max(1, Number(crop.z) || 1));
  const x = Number.isFinite(Number(crop.x)) ? Number(crop.x) : 0;
  const y = Number.isFinite(Number(crop.y)) ? Number(crop.y) : 0;
  return { x, y, z };
}

// Computes percentage-based positioning inside any 1:1 square container (DOM or canvas).
export function cropMetrics(iw, ih, crop) {
  const c = normalizeCrop(crop);
  const w = iw || 1, h = ih || 1;
  const coverW = w >= h ? (w / h) * c.z : c.z;
  const coverH = h >= w ? (h / w) * c.z : c.z;
  const maxX = Math.max(0, (coverW - 1) / 2);
  const maxY = Math.max(0, (coverH - 1) / 2);
  const x = Math.min(maxX, Math.max(-maxX, c.x));
  const y = Math.min(maxY, Math.max(-maxY, c.y));
  return {
    x,
    y,
    z: c.z,
    coverW,
    coverH,
    maxX,
    maxY,
    leftPct: (0.5 - coverW / 2 + x) * 100,
    topPct: (0.5 - coverH / 2 + y) * 100,
    widthPct: coverW * 100,
    heightPct: coverH * 100,
  };
}

export function validatePhotoFile(file) {
  if (!file || (file.type && !ALLOWED.has(file.type))) {
    throw new Error('Please choose a JPEG, PNG, or WebP image.');
  }
}

// Resizes oversized source images while keeping original aspect ratio so non-destructive re-cropping stays crisp.
export async function preparePhoto(file) {
  validatePhotoFile(file);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read this image file.'));
      i.src = url;
    });
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || MAX_DIM) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || MAX_DIM) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported in this browser.');
    ctx.drawImage(img, 0, 0, w, h);

    const outType = file.type === 'image/png' || file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise((res) => canvas.toBlob(res, outType, 0.86));
    if (!blob) throw new Error('Could not process this image.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
