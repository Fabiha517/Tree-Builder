import { useEffect, useState } from 'react';
import { CW } from '../layout.js';
import { nm, years } from '../lib/treeOps.js';
import { avatarClass } from '../lib/avatar.js';
import CroppedPhoto from './CroppedPhoto.jsx';
import STR from '../strings.js';

// One person on the canvas. Drag it to move it; tap it to select it; double-click to edit.
export default function PersonCard({ person, tree, isGuest, x, y, selected, pulse, tag, onDragStart, onDragMove, onDragEnd, onActivate, onEdit }) {
  const name = nm(person, tree);
  const [imgErr, setImgErr] = useState(false);
  useEffect(() => { setImgErr(false); }, [person.photo]);
  const showPhoto = !person.ph && !isGuest && person.photo && !imgErr;
  const cls = 'card' + (person.ph ? ' ph' : '') + (selected ? ' sel' : '') + (pulse ? ' pulse' : '');
  const yr = person.ph ? '' : years(person);
  return (
    <div className={cls} tabIndex={0} onDoubleClick={onEdit} style={{ left: x - CW / 2, top: y }}
         onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}
         onKeyDown={(e) => e.key === 'Enter' && onActivate()}>
      {tag && <em className="tag">{tag}</em>}
      <i className={person.ph ? '' : avatarClass(person.id)}>
        {showPhoto
          ? <CroppedPhoto className="cimg" src={person.photo} crop={person.photoCrop} onError={() => setImgErr(true)} />
          : (Array.from((name || '?').trim())[0] || '?')}
      </i>
      <div className="t"><b>{name || STR.noname}</b>{yr && <small>{yr}</small>}</div>
    </div>
  );
}
