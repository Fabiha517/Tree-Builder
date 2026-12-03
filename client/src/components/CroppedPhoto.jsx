import { useEffect, useRef, useState } from 'react';
import { cropMetrics } from '../lib/photoUpload.js';

// Renders an image inside a 1:1 square/circular container using saved { x, y, z } crop coordinates.
export default function CroppedPhoto({ src, crop, alt = '', className = '', onError }) {
  const imgRef = useRef(null);
  const [nat, setNat] = useState(null);

  useEffect(() => {
    setNat(null);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setNat({ w: el.naturalWidth, h: el.naturalHeight });
    }
  }, [src]);

  const m = nat ? cropMetrics(nat.w, nat.h, crop) : null;
  const style = m
    ? {
        position: 'absolute',
        left: `${m.leftPct}%`,
        top: `${m.topPct}%`,
        width: `${m.widthPct}%`,
        height: `${m.heightPct}%`,
        maxWidth: 'none',
        maxHeight: 'none',
      }
    : undefined;

  return (
    <img
      ref={imgRef}
      className={className}
      src={src}
      alt={alt}
      draggable={false}
      style={style}
      onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
      onError={onError}
    />
  );
}
