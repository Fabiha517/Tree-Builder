import { useEffect, useState } from 'react';
import Button from '../components/Button.jsx';
import Dialog from '../components/Dialog.jsx';
import * as api from '../api.js';
import STR from '../strings.js';

export default function TreeList({ user, onOpen, onLogout }) {
  const [trees, setTrees] = useState(null);
  const [dlg, setDlg] = useState(null);
  const [err, setErr] = useState('');

  const load = () => api.listTrees().then(setTrees).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const ask = (cfg) => setDlg({ ...cfg, id: Math.random() });
  const fail = (e) => setErr(e.message);

  const create = () => ask({
    title: STR.newTree, ok: STR.add, req: 'n',
    fields: [{ k: 'n', l: STR.treeName, p: STR.treeNamePh }],
    cb: (r) => api.createTree(r.n).then(onOpen).catch(fail),
  });
  const rename = (t) => ask({
    title: STR.rename, ok: STR.save, req: 'n',
    fields: [{ k: 'n', l: STR.treeName, v: t.name }],
    cb: (r) => api.renameTree(t.id, r.n).then(load).catch(fail),
  });
  const remove = (t) => ask({
    title: STR.delTreeT(t.name), note: STR.delTreeN, fields: [], ok: STR.delTree,
    cb: () => api.deleteTree(t.id).then(load).catch(fail),
  });

  return (
    <div className="list">
      <div className="row mid">
        <h1 className="grow">{STR.hello(user.name)}</h1>
        <Button variant="secondary" onClick={onLogout}>{STR.logOut}</Button>
      </div>
      <div className="row mid">
        <h2 className="grow">{STR.myTrees}</h2>
        <Button onClick={create}>{STR.newTree}</Button>
      </div>
      {err && <p className="err">{err}</p>}
      {trees && !trees.length && <p>{STR.noTrees}</p>}
      {(trees || []).map((t) => (
        <div className="tcard" key={t.id}>
          <div className="grow">
            <b>{t.name}</b>
            <small>{STR.people(t.people)} · {STR.updated(new Date(t.updated_at).toLocaleDateString())}</small>
          </div>
          <Button onClick={() => onOpen({ id: t.id, name: t.name })}>{STR.open}</Button>
          <Button variant="secondary" onClick={() => rename(t)}>{STR.rename}</Button>
          <Button variant="danger" onClick={() => remove(t)}>{STR.delTree}</Button>
        </div>
      ))}
      {dlg && <Dialog key={dlg.id} d={dlg} close={() => setDlg(null)} />}
    </div>
  );
}