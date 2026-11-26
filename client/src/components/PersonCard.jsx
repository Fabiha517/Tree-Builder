import { CW } from '../layout.js';
import { nm, years } from '../lib/treeOps.js';
import { avatarClass } from '../lib/avatar.js';
import STR from '../strings.js';

// One person on the canvas. Drag it to move it; tap it to select it; double-click to edit.
export default function PersonCard({ person, x, y, selected, pulse, tag, onDragStart, onDragMove, onDragEnd, onActivate, onEdit }) {
  const name = nm(person);
  const cls = 'card' + (person.ph ? ' ph' : '') + (selected ? ' sel' : '') + (pulse ? ' pulse' : '');
  return (
    <div className={cls} tabIndex={0} onDoubleClick={onEdit} style={{ left: x - CW / 2, top: y }}
         onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}
         onKeyDown={(e) => e.key === 'Enter' && onActivate()}>
      {tag && <em className="tag">{tag}</em>}
      <i className={person.ph ? '' : avatarClass(person.id)}>{Array.from((name || '?').trim())[0] || '?'}</i>
      <div className="t"><b>{name || STR.noname}</b><small>{years(person)}</small></div>
    </div>
  );
}
