import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { layout, CH } from '../layout.js';
import usePanZoom from '../hooks/usePanZoom.js';
import PersonCard from './PersonCard.jsx';
import Connectors from './Connectors.jsx';
import { mates, nm } from '../lib/treeOps.js';
import STR from '../strings.js';

// The pannable, zoomable field. Cards can be dragged to adjust spacing and alignment.
const TreeCanvas = forwardRef(function TreeCanvas(
  { tree, isGuest, selectedId, pulseId, focus, onSelect, onDeselect, onMove, onEdit, children },
  ref
) {
  const L = useMemo(() => layout(tree), [tree]);
  const pz = usePanZoom({ onTap: onDeselect });
  const [drag, setDrag] = useState(null);
  const dr = useRef(null);

  const centerOn = (id) =>
    pz.fit(L.bounds, id && L.pos[id] != null ? { x: L.pos[id], y: L.top[id] + CH / 2 } : null);
  useEffect(() => { centerOn(focus ? focus.id : null); /* eslint-disable-next-line */ }, [focus && focus.key]);

  useImperativeHandle(ref, () => ({
    zoomIn: () => pz.zoomBy(1.25),
    zoomOut: () => pz.zoomBy(0.8),
    fitTree: () => pz.fit(L.bounds),
    focusPerson: (id, opts) => {
      if (L.pos[id] != null) pz.focusPoint({ x: L.pos[id], y: L.top[id] + CH / 2 }, opts);
    },
  }));

  const down = (e, id) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dr.current = { id, sx: e.clientX, sy: e.clientY, moved: false, dx: 0, dy: 0 };
  };
  const move = (e) => {
    const d = dr.current;
    if (!d) return;
    const mx = e.clientX - d.sx, my = e.clientY - d.sy;
    if (!d.moved && Math.hypot(mx, my) < 6) return;
    d.moved = true; d.dx = mx / pz.view.k; d.dy = my / pz.view.k;
    setDrag({ id: d.id, dx: d.dx, dy: d.dy });
  };
  const up = () => {
    const d = dr.current;
    dr.current = null; setDrag(null);
    if (!d) return;
    if (d.moved) onMove(d.id, d.dx, d.dy); else onSelect(d.id);
  };

  const pos = { ...L.pos }, top = { ...L.top };
  if (drag) { pos[drag.id] += drag.dx; top[drag.id] += drag.dy; }

  const tags = {};
  Object.values(tree.people).forEach((p) => {
    const m = mates(tree, p.id);
    if (m.length === 1 && tree.people[m[0]] && mates(tree, m[0]).length > 1) {
      tags[p.id] = STR.partnerOf(nm(tree.people[m[0]], tree) || STR.noname);
    }
  });
  return (
    <div id="vp" ref={pz.vpRef} {...pz.handlers}>
      <div id="w" className={pz.dragging ? 'n' : ''}
           style={{ transform: `translate(${pz.view.x}px,${pz.view.y}px) scale(${pz.view.k})` }}>
        <Connectors tree={tree} pos={pos} top={top} />
        {Object.values(tree.people).map((p) => (
          <PersonCard key={p.id} person={p} tree={tree} isGuest={isGuest} x={pos[p.id]} y={top[p.id]}
                      selected={p.id === selectedId} pulse={p.id === pulseId}
                      onDragStart={(e) => down(e, p.id)} onDragMove={move} onDragEnd={up}
                      onActivate={() => onSelect(p.id)} onEdit={() => onEdit(p.id)} />
        ))}
      </div>
      {children}
    </div>
  );
});

export default TreeCanvas;
