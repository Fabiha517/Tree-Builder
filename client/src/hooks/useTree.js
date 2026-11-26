import { useEffect, useRef, useState } from 'react';
import { getTree, saveTree } from '../api.js';

// Loads the user's tree, autosaves it, and keeps an undo history.
// If loading fails, nothing is saved, so a failed load can never overwrite the real tree.
export default function useTree() {
  const [tree, setTree] = useState(null);
  const [status, setStatus] = useState('');
  const [loadError, setLoadError] = useState(false);
  const hist = useRef([]);
  const dirty = useRef(false);
  const latest = useRef(null);

  useEffect(() => {
    getTree().then((t) => setTree(t.data)).catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    latest.current = tree;
    if (!tree || !dirty.current) return;
    const t = setTimeout(() => {
      dirty.current = false;
      saveTree(tree)
        .then(() => setStatus('saved'))
        .catch(() => { dirty.current = true; setStatus('error'); });
    }, 400);
    return () => clearTimeout(t);
  }, [tree]);

  // save anything unsaved when the tab closes or the user logs out
  useEffect(() => {
    const flush = (keepalive) => {
      if (dirty.current && latest.current) {
        dirty.current = false;
        saveTree(latest.current, keepalive).catch(() => {});
      }
    };
    const onHide = () => flush(true);
    window.addEventListener('pagehide', onHide);
    return () => { window.removeEventListener('pagehide', onHide); flush(false); };
  }, []);

  const commit = (fn) => {
    const next = structuredClone(tree);
    const result = fn(next);
    hist.current.push(tree);
    if (hist.current.length > 40) hist.current.shift();
    dirty.current = true;
    setTree(next);
    return { next, result };
  };
  const undo = () => {
    const prev = hist.current.pop();
    if (!prev) return null;
    dirty.current = true;
    setTree(prev);
    return prev;
  };
  const reset = (t) => { hist.current = []; dirty.current = true; setTree(t); };

  return { tree, status, loadError, commit, undo, reset };
}