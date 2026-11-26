import { useEffect, useRef, useState } from 'react';

// Pan (drag the background), zoom (wheel, pinch, buttons) and fit-to-view.
export default function usePanZoom({ onTap }) {
  const vpRef = useRef(null);
  const ptr = useRef(new Map());
  const mv = useRef(0);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [dragging, setDragging] = useState(false);

  const zoomAt = (cx, cy, f) => {
    const r = vpRef.current.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
    setView((v) => {
      const k = Math.min(2, Math.max(0.2, v.k * f));
      return { x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k, k };
    });
  };
  const zoomBy = (f) => {
    const r = vpRef.current.getBoundingClientRect();
    zoomAt(r.left + r.width / 2, r.top + r.height / 2, f);
  };
  const fit = (b, pt) => {
    const el = vpRef.current;
    if (!el || !b) return;
    let k = Math.max(Math.min(1, el.clientWidth / b.w, el.clientHeight / b.h), 0.3);
    let x = (el.clientWidth - b.w * k) / 2 - b.x0 * k;
    let y = (el.clientHeight - b.h * k) / 2 - b.y0 * k;
    if (pt && k < 0.7) { k = 0.8; x = el.clientWidth / 2 - pt.x * k; y = el.clientHeight / 2 - pt.y * k; }
    setView({ x, y, k });
  };

  useEffect(() => {
    const el = vpRef.current;
    const h = (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.1 : 0.9); };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []);

  const handlers = {
    onPointerDown: (e) => {
      if (e.target.closest('.card,.zc')) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      ptr.current.set(e.pointerId, [e.clientX, e.clientY]);
      mv.current = 0;
      setDragging(true);
    },
    onPointerMove: (e) => {
      const m = ptr.current;
      if (!m.has(e.pointerId)) return;
      const o = m.get(e.pointerId), n = [e.clientX, e.clientY];
      if (m.size === 1) {
        setView((v) => ({ ...v, x: v.x + n[0] - o[0], y: v.y + n[1] - o[1] }));
        mv.current += Math.abs(n[0] - o[0]) + Math.abs(n[1] - o[1]);
      } else {
        const ot = [...m].find((q) => q[0] !== e.pointerId)[1];
        const d0 = Math.hypot(o[0] - ot[0], o[1] - ot[1]), d1 = Math.hypot(n[0] - ot[0], n[1] - ot[1]);
        if (d0) zoomAt((n[0] + ot[0]) / 2, (n[1] + ot[1]) / 2, d1 / d0);
        mv.current = 9;
      }
      m.set(e.pointerId, n);
    },
    onPointerUp: (e) => {
      const m = ptr.current;
      if (!m.has(e.pointerId)) return;
      m.delete(e.pointerId);
      if (!m.size) { setDragging(false); if (mv.current < 5 && onTap) onTap(); }
    },
  };
  handlers.onPointerCancel = handlers.onPointerUp;

  return { vpRef, view, dragging, handlers, zoomBy, fit };
}
