import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import CroppedPhoto from './CroppedPhoto.jsx';
import { cropMetrics, normalizeCrop } from '../lib/photoUpload.js';
import STR from '../strings.js';

// Interactive 1:1 square + circular avatar crop editor (drag to pan, slider/buttons/wheel to zoom).
export default function PhotoCropModal({ src, initialCrop, busy, error, onSave, onClose }) {
  const [crop, setCrop] = useState(() => normalizeCrop(initialCrop));
  const [nat, setNat] = useState({ w: 1, h: 1 });
  const dragRef = useRef(null);
  const boxRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setNat({ w: el.naturalWidth, h: el.naturalHeight });
    }
  }, [src]);

  const m = cropMetrics(nat.w, nat.h, crop);

  const setZoom = (nextZ) => {
    const z = Math.min(4, Math.max(1, Number(nextZ) || 1));
    setCrop((prev) => {
      const clamped = cropMetrics(nat.w, nat.h, { ...prev, z });
      return { x: clamped.x, y: clamped.y, z: clamped.z };
    });
  };

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      setZoom(m.z + (e.deltaY < 0 ? 0.15 : -0.15));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const onDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = boxRef.current?.getBoundingClientRect();
    dragRef.current = { sx: e.clientX, sy: e.clientY, cx: m.x, cy: m.y, size: rect?.width || 260 };
  };

  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.sx) / d.size;
    const dy = (e.clientY - d.sy) / d.size;
    const next = cropMetrics(nat.w, nat.h, { x: d.cx + dx, y: d.cy + dy, z: m.z });
    setCrop({ x: next.x, y: next.y, z: next.z });
  };

  const onUp = () => { dragRef.current = null; };

  const modal = (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
         onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="dlg crop-dlg" role="dialog" aria-modal="true" aria-label={STR.cropTitle}>
        <div className="crop-head">
          <h2>{STR.cropTitle}</h2>
          <p>{STR.cropHint}</p>
        </div>

        <div className="crop-stage">
          <div className="crop-box" ref={boxRef} onPointerDown={onDown} onPointerMove={onMove}
               onPointerUp={onUp} onPointerCancel={onUp}>
            <img ref={imgRef} key={src} src={src} alt="" draggable={false} style={{
              position: 'absolute',
              left: `${m.leftPct}%`,
              top: `${m.topPct}%`,
              width: `${m.widthPct}%`,
              height: `${m.heightPct}%`,
              maxWidth: 'none',
              maxHeight: 'none',
            }} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth || 1, h: e.currentTarget.naturalHeight || 1 })} />
            <div className="crop-mask" aria-hidden="true" />
          </div>
        </div>

        <div className="crop-controls">
          <div className="crop-preview" aria-hidden="true">
            <span className="crop-mini">
              <CroppedPhoto src={src} crop={m} className="cimg" />
            </span>
            <small>{STR.cropPreview}</small>
          </div>

          <div className="crop-zoom">
            <button type="button" className="cz-btn" aria-label={STR.zout} onClick={() => setZoom(m.z - 0.2)}>
              <Icon name="minus" size={16} />
            </button>
            <input type="range" min="1" max="4" step="0.05" value={m.z} aria-label={STR.cropZoom}
                   onChange={(e) => setZoom(parseFloat(e.target.value))} />
            <button type="button" className="cz-btn" aria-label={STR.zin} onClick={() => setZoom(m.z + 0.2)}>
              <Icon name="plus" size={16} />
            </button>
          </div>
        </div>

        {error && <p className="err">{error}</p>}
        <div className="row">
          <Button type="button" className="grow" disabled={busy}
                  onClick={() => onSave({ x: Number(m.x.toFixed(4)), y: Number(m.y.toFixed(4)), z: Number(m.z.toFixed(3)) })}>
            {busy ? STR.photoUploading : STR.saveCrop}
          </Button>
          <Button variant="secondary" className="grow" disabled={busy} onClick={onClose}>{STR.cancel}</Button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
