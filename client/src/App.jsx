import { useEffect, useState } from 'react';
import useTree from './hooks/useTree.js';
import useToast from './hooks/useToast.js';
import { personDialog } from './lib/personActions.js';
import StartScreen from './screens/StartScreen.jsx';
import Header from './components/Header.jsx';
import TreeCanvas from './components/TreeCanvas.jsx';
import ActionPanel from './components/ActionPanel.jsx';
import Toast from './components/Toast.jsx';
import Dialog from './components/Dialog.jsx';
import STR from './strings.js';
import { empty, newPerson, movePerson, tidy, linkParent, removePerson, nm } from './lib/treeOps.js';
import { downloadTreePdf } from './lib/exportPdf.js';
import Button from './components/Button.jsx';


// App only wires things together. The pieces live in components/, screens/, hooks/ and lib/.
export default function App({ onLogout }) {
  const { tree, status, loadError, commit, undo, reset } = useTree();
  const { toast, say } = useToast();
  const [screen, setScreen] = useState(null);
  const [sel, setSel] = useState(null);
  const [dlg, setDlg] = useState(null);
  const [focus, setFocus] = useState(null);
  const [pulse, setPulse] = useState(null);

  useEffect(() => {
    if (tree && screen === null) setScreen(Object.keys(tree.people).length ? 'app' : 'start');
  }, [tree, screen]);

  // one place for every change: records history, updates selection, shows a message
  const mut = (fn, o = {}) => {
    const { next, result } = commit(fn);
    if (typeof result === 'string' && next.people[result]) {
      setSel(result);
      if (o.focus) {
        setFocus({ id: result, key: Date.now() });
        setPulse(result);
        setTimeout(() => setPulse(null), 2000);
      }
    } else if (sel && !next.people[sel]) setSel(null);
    if (o.refit) setFocus({ id: null, key: Date.now() });
    if (o.msg) say(o.msg, o.undoable);
  };

  const onUndo = () => {
    const prev = undo();
    if (!prev) return say(STR.nothing);
    if (sel && !prev.people[sel]) setSel(null);
    say(STR.undone);
  };
    useEffect(() => {
    const h = (e) => {
      if (screen !== 'app' || dlg) return;
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const t = e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
      e.preventDefault();
      onUndo();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
  const begin = (name) => {
    const d = empty();
    const id = newPerson(d, { n: name });
    reset(d);
    setSel(id); setFocus({ id, key: Date.now() }); setPulse(id);
    setTimeout(() => setPulse(null), 2000);
    setScreen('app');
  };
  const open = (cfg) => setDlg({ ...cfg, id: Math.random() });
  const startOver = () => open({
    title: STR.overT, note: STR.overN, fields: [], ok: STR.clear,
    cb: () => { reset(empty()); setSel(null); setScreen('start'); },
  });
   const onEdit = (id) => {
    setSel(id);
    open(personDialog('ed', tree, id, mut, say));
  };
  const onAction = (a) => {
    if (a === 'rm') {
      const N = nm(tree.people[sel]) || STR.noname;
      mut((d) => { removePerson(d, sel); }, { msg: STR.removed(N), undoable: true });
      return;
    }
    if (a.startsWith('link:')) {
      const pid = a.slice(5);
      mut((d) => linkParent(d, sel, pid), { msg: STR.linked(nm(tree.people[pid]) || STR.noname) });
      return;
    }
    open(personDialog(a, tree, sel, mut, say));
  };
   if (loadError) {
    return (
      <div className="c">
        <p className="err">{STR.loadErr}</p>
        <Button onClick={() => window.location.reload()}>{STR.retry}</Button>
      </div>
    );
  }
  if (screen === null) return <div className="c"><p>{STR.loading}</p></div>;
  if (screen === 'start') return <StartScreen onBegin={begin} />;
  const hasPeople = Object.keys(tree.people).length > 0;
   const onPdf = async () => {
    if (!hasPeople) return;
    say(STR.pdfMaking);
    await new Promise((r) => setTimeout(r, 60));   // let the message show before the work starts
    try { await downloadTreePdf(tree); say(STR.pdfDone); }
    catch { say(STR.pdfFail); }
  };

  return (
    <>
    <div id="app">
                <Header onLogout={onLogout} status={status} onUndo={onUndo} onStartOver={startOver} onPdf={onPdf}
                                      onTidy={() => mut((d) => tidy(d), { msg: STR.tidied, refit: true, undoable: true })} />
         {hasPeople ? (
        <TreeCanvas tree={tree} selectedId={sel} pulseId={pulse} focus={focus}
                    onSelect={setSel} onDeselect={() => setSel(null)} onEdit={onEdit}
                    onMove={(id, dx, dy) => mut((d) => movePerson(d, id, dx, dy))}>
          <Toast toast={toast} onUndo={onUndo} />
        </TreeCanvas>
      ) : (
        <div className="c">
          <h1>{STR.emptyTitle}</h1>
          <p>{STR.emptyNote}</p>
          <Button onClick={addFirst}>{STR.addFirst}</Button>
          <Toast toast={toast} onUndo={onUndo} />
        </div>
      )}
      {hasPeople && <ActionPanel tree={tree} selectedId={sel} onAction={onAction} />}
      {dlg && <Dialog key={dlg.id} d={dlg} close={() => setDlg(null)} />}
    </div>
   
    </>
  );
}
