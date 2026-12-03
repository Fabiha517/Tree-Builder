import { useEffect, useRef, useState } from 'react';
import useTree from './hooks/useTree.js';
import { personDialog } from './lib/personActions.js';
import { clearGuestTree, dismissGuestImport, isGuestImportDismissed, loadGuestTree } from './lib/guestTree.js';
import StartScreen from './screens/StartScreen.jsx';
import Header from './components/Header.jsx';
import TreeCanvas from './components/TreeCanvas.jsx';
import PersonPanel from './components/PersonPanel.jsx';
import Dialog from './components/Dialog.jsx';
import Icon from './components/Icon.jsx';
import STR from './strings.js';
import { empty, newPerson, addParents, movePerson, tidy, linkParent, removePerson, nm } from './lib/treeOps.js';
import { downloadTreePdf } from './lib/exportPdf.js';
import Button from './components/Button.jsx';


// App only wires things together. The pieces live in components/, screens/, hooks/ and lib/.
export default function App({ user, onLogout, onAuth, onBack }) {
  const isGuest = !user;
  const { tree, status, loadError, commit, undo, reset } = useTree({ isGuest });
  const [screen, setScreen] = useState(null);
  const [sel, setSel] = useState(null);
  const [dlg, setDlg] = useState(null);
  const [focus, setFocus] = useState(null);
  const [pulse, setPulse] = useState(null);
  const [panelOpen, setPanelOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth > 900));
  const [tab, setTab] = useState('personal');
  const [focusNameKey, setFocusNameKey] = useState(0);
  const canvasRef = useRef(null);
  const guestChecked = useRef(false);

  useEffect(() => {
    if (tree && screen === null) setScreen(Object.keys(tree.people).length ? 'app' : 'start');
  }, [tree, screen]);

  useEffect(() => {
    if (isGuest || !tree || guestChecked.current) return;
    guestChecked.current = true;
    const guest = loadGuestTree();
    const gn = Object.keys(guest.people).length;
    if (!gn || isGuestImportDismissed(user.id, guest)) return;
    const an = Object.keys(tree.people).length;
    open({
      title: STR.importGuestT,
      note: an ? STR.importGuestReplace(gn, an) : STR.importGuestEmpty(gn),
      fields: [],
      ok: an ? STR.replaceWithGuestBtn : STR.importGuestBtn,
      okVariant: an ? 'danger' : 'primary',
      cancel: an ? STR.keepAccountBtn : STR.startFreshBtn,
      onCancel: () => dismissGuestImport(user.id, guest),
      cb: () => {
        reset(guest);
        clearGuestTree();
        setSel(null);
        setFocus({ id: null, key: Date.now() });
        setScreen('app');
      },
    });
  }, [isGuest, tree, user]);

  const say = (msg) => open({ title: msg, fields: [], ok: STR.close, cb: () => {} });

  // one place for every change: records history, updates selection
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
  };

  const onUndo = () => {
    const prev = undo();
    if (!prev) return;
    if (sel && !prev.people[sel]) setSel(null);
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
    setPanelOpen(true);
    setTab('personal');
    setFocusNameKey((k) => k + 1);
  };
  const onSelect = (id) => {
    const wasSelected = id === sel;
    const wasOpen = panelOpen;
    setSel(id);
    setPanelOpen(true);
    if (!wasSelected) {
      const openingDesktop = !wasOpen && typeof window !== 'undefined' && window.innerWidth > 900;
      canvasRef.current?.focusPerson(id, { widthAdjust: openingDesktop ? -340 : 0 });
    }
  };
  const onSaveDetails = (r) => {
    mut((d) => {
      if (d.people[sel]) Object.assign(d.people[sel], { n: r.n, b: r.b, d: r.d, ph: 0 });
    }, { msg: STR.detailsSaved });
  };
  const onSaveBio = (bio) => {
    mut((d) => {
      if (d.people[sel]) d.people[sel].bio = bio;
    }, { msg: STR.bioSaved, undoable: true });
  };
  const onSavePhoto = (photo, photoCrop) => {
    mut((d) => {
      if (!d.people[sel]) return;
      d.people[sel].photo = photo;
      if (photoCrop) d.people[sel].photoCrop = photoCrop;
      else delete d.people[sel].photoCrop;
    }, { msg: photo ? STR.photoSaved : STR.photoRemoved, undoable: true });
  };
  const onSaveCrop = (photoCrop) => {
    mut((d) => {
      if (d.people[sel]) d.people[sel].photoCrop = photoCrop;
    }, { msg: STR.photoSaved, undoable: true });
  };
  const onAction = (a) => {
    if (a === 'parents') {
      mut((d) => addParents(d, sel), { msg: STR.addedParents, focus: true, undoable: true });
      return;
    }
    if (a === 'rm') {
      const N = nm(tree.people[sel], tree) || STR.noname;
      mut((d) => { removePerson(d, sel); }, { msg: STR.removed(N), undoable: true });
      return;
    }
    if (a.startsWith('link:')) {
      const pid = a.slice(5);
      mut((d) => linkParent(d, sel, pid), { msg: STR.linked(nm(tree.people[pid], tree) || STR.noname) });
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
  if (screen === 'start') {
    return (
      <>
        <StartScreen onBegin={begin} onBack={onBack} />
        {dlg && <Dialog key={dlg.id} d={dlg} close={() => setDlg(null)} />}
      </>
    );
  }
  const hasPeople = Object.keys(tree.people).length > 0;
   const runPdfExport = async (treeName) => {
    if (!hasPeople) return;
    const name = String(treeName || STR.defaultTreeName).trim() || STR.defaultTreeName;
    let exportTree = tree;
    if (name !== tree.name) {
      const { next } = commit((d) => { d.name = name; });
      exportTree = next;
    }
    try { await downloadTreePdf(exportTree, name); }
    catch { say(STR.pdfFail); }
  };

   const onPdf = () => {
    if (!hasPeople) return;
    open({
      title: STR.pdfNameT,
      ok: STR.pdf,
      req: 'n',
      reqMsg: STR.needTreeName,
      fields: [{ k: 'n', l: STR.treeName, v: tree.name || STR.defaultTreeName, p: STR.defaultTreeName }],
      cb: (r) => runPdfExport(r.n),
    });
  };

  return (
    <>
    <div id="app">
      <Header isGuest={isGuest} status={status} hasPeople={hasPeople} onLogout={onLogout} onAuth={onAuth}
              onUndo={onUndo} onStartOver={startOver} onPdf={onPdf}
              onZoomIn={() => canvasRef.current?.zoomIn()}
              onZoomOut={() => canvasRef.current?.zoomOut()}
              onFitTree={() => canvasRef.current?.fitTree()}
              onTidy={() => mut((d) => tidy(d), { msg: STR.tidied, refit: true, undoable: true })} />
      {hasPeople ? (
        <main id="workspace">
          <PersonPanel tree={tree} selectedId={sel} isGuest={isGuest} open={panelOpen} tab={tab}
                       focusNameKey={focusNameKey} onToggle={() => setPanelOpen((o) => !o)}
                       onTab={setTab} onAction={onAction} onAuth={onAuth}
                       onSaveDetails={onSaveDetails} onSaveBio={onSaveBio}
                       onSavePhoto={onSavePhoto} onSaveCrop={onSaveCrop} />
          {panelOpen && <div className="sp-backdrop" onClick={() => setPanelOpen(false)} aria-hidden="true" />}
          <div className="canvas-wrap">
            {!panelOpen && (
              <button type="button" className="sp-expand" title={STR.expandPanel} aria-label={STR.expandPanel}
                      onClick={() => setPanelOpen(true)}>
                <Icon name="chevRight" size={18} />
              </button>
            )}
            <TreeCanvas ref={canvasRef} tree={tree} isGuest={isGuest} selectedId={sel} pulseId={pulse} focus={focus}
                        onSelect={onSelect} onDeselect={() => setSel(null)} onEdit={onEdit}
                        onMove={(id, dx, dy) => mut((d) => movePerson(d, id, dx, dy))} />
          </div>
        </main>
      ) : (
        <div className="c">
          <h1>{STR.emptyTitle}</h1>
          <p>{STR.emptyNote}</p>
          <Button onClick={addFirst}>{STR.addFirst}</Button>
        </div>
      )}
      {dlg && <Dialog key={dlg.id} d={dlg} close={() => setDlg(null)} />}
    </div>
   
    </>
  );
}
