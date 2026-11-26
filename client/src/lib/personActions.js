import STR from '../strings.js';
import {
  nm, addParent, addChild, addPartner, addSibling, fillPlaceholder, removePerson, mates,
  children, parents, linkParent, linkProblem, connectPartner, connectionsOf, disconnect,
} from './treeOps.js';

export function personDialog(action, tree, id, mut, say) {
  const x = tree.people[id];
  const N = nm(x) || STR.noname;
  const og = x.g === 'm' ? 'f' : x.g === 'f' ? 'm' : '';
  const base = [{ k: 'n', l: STR.name, p: STR.namePh }, { k: 'b', l: STR.born, num: 1 }];
  const add = (title, extra, fn, ok = STR.add) => ({
    title, fields: base.concat(extra || []), ok, req: 'n',
    cb: (r) => mut((d) => fn(d, r), { msg: STR.added(r.n), focus: true }),
  });
  if (action.startsWith('ch:')) {
    const w = action.slice(3);   // '' means the other parent is unknown
    return add(STR.tCh(N), 0, (d, r) => addChild(d, id, w, r.n, r.b));
  }
  switch (action) {
        case 'ed': {
      const mg = mates(tree, id).map((m) => tree.people[m]).find((p) => p && p.g);
      const g0 = x.g || (x.ph && mg ? (mg.g === 'm' ? 'f' : 'm') : '');
      return {
        title: STR.edit, ok: STR.save, req: 'n',
        fields: [
          { k: 'n', l: STR.name, v: x.ph ? '' : x.n },
          { k: 'b', l: STR.born, v: x.b, num: 1 },
          { k: 'd', l: STR.died, v: x.d, num: 1 },
          { k: 'g', l: STR.gender, v: g0, opts: [['', STR.notSet], ['m', STR.man], ['f', STR.woman]] },
        ],
        cb: (r) => mut((d) => { Object.assign(d.people[id], { n: r.n, b: r.b, d: r.d, g: r.g, ph: 0 }); }),
      };
    }
    case 'fa': return add(STR.tFa(N), 0, (d, r) => addParent(d, id, 'm', r.n, r.b));
    case 'mo': return add(STR.tMo(N), 0, (d, r) => addParent(d, id, 'f', r.n, r.b));
    case 'asFa': return add(STR.tAsFa, 0, (d, r) => fillPlaceholder(d, id, 'm', r.n, r.b), STR.save);
    case 'asMo': return add(STR.tAsMo, 0, (d, r) => fillPlaceholder(d, id, 'f', r.n, r.b), STR.save);
        case 'pa': {
      const kids = x.ph ? [] : children(tree, id).filter((c) => {
        const others = parents(tree, c).filter((p) => p !== id);
        return tree.people[c] && (!others.length || others.every((p) => tree.people[p] && tree.people[p].ph));
      });
      const existing = x.ph ? [] : Object.values(tree.people)
        .filter((p) => p.id !== id && !p.ph && !linkProblem(tree, 'partner', id, p.id))
        .sort((a, b) => a.n.localeCompare(b.n))
        .map((p) => [p.id, p.n + (p.b ? ` (${p.b})` : '')]);
      const isNew = { when: ['mode', 'new'] };
      return {
        title: x.ph ? STR.tOther : STR.tPa(N), ok: STR.add,
        req: (v) => (v.mode === 'old' ? 'who' : 'n'),
        fields: [
          ...(existing.length ? [{ k: 'mode', l: STR.who2, seg: [['new', STR.newPerson], ['old', STR.existingPerson]] }] : []),
          { k: 'n', l: STR.name, p: STR.namePh, ...isNew },
          { k: 'b', l: STR.born, num: 1, ...isNew },
          ...(kids.length ? [{ k: 'kids', l: STR.alsoParent, checks: kids.map((c) => [c, nm(tree.people[c]) || STR.noname]), ...isNew }] : []),
          ...(existing.length ? [{ k: 'who', l: STR.pickPerson, opts: existing, when: ['mode', 'old'] }] : []),
        ],
        cb: (r) => (r.mode === 'old'
          ? mut((d) => connectPartner(d, id, r.who), { msg: STR.connected(N, tree.people[r.who].n) })
          : mut((d) => addPartner(d, id, r.n, r.b, og, r.kids || []), { msg: STR.added(r.n), focus: true })),
      };
    }
    case 'si': return add(STR.tSi(N), 0, (d, r) => addSibling(d, id, r.n, r.b));
        case 'cn': {
      const others = Object.values(tree.people)
        .filter((p) => p.id !== id && !p.ph)
        .sort((a, b) => a.n.localeCompare(b.n))
        .map((p) => [p.id, p.n + (p.b ? ` (${p.b})` : '')]);
      return {
        title: STR.tCn(N), ok: STR.connect,
        fields: [
          { k: 'rel', l: STR.relation, opts: [['child', STR.relChild(N)], ['parent', STR.relParent(N)], ['partner', STR.relPartner(N)]] },
          { k: 'who', l: STR.whoIs, opts: others },
        ],
        cb: (r) => {
          const partner = r.rel === 'partner';
          const a = partner || r.rel === 'parent' ? id : r.who;   // parent side
          const b = partner ? r.who : r.rel === 'parent' ? r.who : id;   // child side
          const bad = linkProblem(tree, partner ? 'partner' : 'parent', a, b);
          if (bad) return say(STR.cant[bad]);
          mut((d) => (partner ? connectPartner(d, a, b) : linkParent(d, b, a)),
            { msg: STR.connected(N, tree.people[r.who].n) });
        },
      };
    }
    case 'dc': {
      const label = { par: STR.lblParent, chi: STR.lblChild, mat: STR.lblPartner };
      const opts = connectionsOf(tree, id).map((c) =>
        [c.key, label[c.key.slice(0, 3)](nm(tree.people[c.other]) || STR.noname)]);
      return {
        title: STR.tDc(N), note: STR.dcNote, ok: STR.disconnect,
        fields: [{ k: 'c', l: STR.which, opts }],
        cb: (r) => mut((d) => disconnect(d, r.c, id), { msg: STR.disconnected, undoable: true }),
      };
    }
       default:
      return add(STR.tCh(N), 0, (d, r) => addChild(d, id, '', r.n, r.b));
  }
}
