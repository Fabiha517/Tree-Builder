import Button from './Button.jsx';
import Icon from './Icon.jsx';
import { parents, mates, nm, years, hasPlaceholderParent, coParentCandidates, connectionsOf } from '../lib/treeOps.js';
import { avatarClass } from '../lib/avatar.js';
import STR from '../strings.js';

const ICONS = { fa: 'parent', mo: 'parent', pa: 'heart', ch: 'child', si: 'users', dc: 'unlink', rm: 'trash' };
const iconFor = (a) => (a.startsWith('link:') ? 'link' : a.startsWith('ch:') ? 'child' : ICONS[a] || 'plus');

function Act({ a, label, hl, onAction }) {
  return (
    <button type="button" className={'act' + (hl ? ' hl' : '')} onClick={() => onAction(a)}>
      <span className="ico"><Icon name={iconFor(a)} size={18} /></span>
      <span>{label}</span>
    </button>
  );
}

// Bottom bar: one slim row. Who is selected, what you can add, and small icons for edit and delete.
export default function ActionPanel({ tree, selectedId, onAction }) {
  const x = tree.people[selectedId];
  if (!x) {
    return <div id="panel" className="idle"><Icon name="target" size={18} /><p>{STR.tap}</p></div>;
  }

  const ps = parents(tree, selectedId).map((a) => tree.people[a]).filter(Boolean);
  const canParent = ps.length < 2 && !hasPlaceholderParent(tree, selectedId);
  const add = [];
  const manage = [];

  if (!x.ph) {
    coParentCandidates(tree, selectedId).forEach((id) =>
      add.push(['link:' + id, STR.linkParent(nm(tree.people[id]) || STR.noname), true]));
    if (canParent && !ps.some((q) => q.g === 'm')) add.push(['fa', STR.aFa]);
    if (canParent && !ps.some((q) => q.g === 'f')) add.push(['mo', STR.aMo]);
    add.push(['pa', STR.aPa]);

    const partners = mates(tree, selectedId).filter((m) => tree.people[m] && !tree.people[m].ph);
    if (partners.length) {
      partners.forEach((m) => add.push(['ch:' + m, STR.aChWith(nm(tree.people[m]) || STR.noname)]));
      add.push(['ch:', STR.aChElse]);
    } else {
      add.push(['ch', STR.aCh]);
    }
    add.push(['si', STR.aSi]);
    if (connectionsOf(tree, selectedId).length) manage.push(['dc', STR.aDisconnect]);
    manage.push(['rm', STR.del]);
  }

  const name = nm(x) || STR.noname;
  const sub = x.ph ? STR.unkHint : Object.keys(tree.people).length === 1 ? STR.first : years(x);
  return (
    <div id="panel">
      <div className="pin">
        <div className="who">
          <span className={'av ' + (x.ph ? 'ph' : avatarClass(x.id))}>{Array.from(name.trim())[0] || '?'}</span>
          <div className="wt">
            <h3>{name}</h3>
            {sub && <p title={sub}>{sub}</p>}
          </div>
          <Button variant={x.ph ? 'primary' : 'ghost'} icon="edit" className="ed" title={STR.edit} aria-label={STR.edit}
                  onClick={() => onAction('ed')}>{x.ph ? STR.nameThem : STR.editShort}</Button>
        </div>
        {add.length > 0 && (
          <div className="acts">
            {add.map(([a, label, hl]) => <Act key={a} a={a} label={label} hl={hl} onAction={onAction} />)}
          </div>
        )}
        {manage.length > 0 && (
          <div className="manage">
            {manage.map(([a, label]) => (
              <Button key={a} variant={a === 'rm' ? 'danger' : 'ghost'} icon={iconFor(a)} title={label} aria-label={label}
                      onClick={() => onAction(a)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
