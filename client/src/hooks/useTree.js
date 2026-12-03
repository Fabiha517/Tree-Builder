import { useEffect, useRef, useState } from 'react';
import { getTree, saveTree } from '../api.js';
import { loadGuestTree, saveGuestTree } from '../lib/guestTree.js';

// Loads the user's tree (from PostgreSQL when authenticated, or localStorage in guest mode),
// autosaves changes, and keeps an undo history.
// If loading fails, nothing is saved, so a failed load can never overwrite the real tree.
export default function useTree({ isGuest = false } = {}) {
  const [tree, setTree] = useState(() => (isGuest ? loadGuestTree() : null));
  const [status, setStatus] = useState(() => (
    isGuest && Object.keys(loadGuestTree().people).length ? 'saved' : ''
  ));
  const [loadError, setLoadError] = useState(false);
  const hist = useRef([]);
  const dirty = useRef(false);
  const latest = useRef(tree);

  useEffect(() => {
    if (isGuest) return;
    getTree().then((t) => setTree(t.data)).catch(() => setLoadError(true));
  }, [isGuest]);

  useEffect(() => {
    latest.current = tree;
    if (!tree || !dirty.current) return;
    if (isGuest) {
      dirty.current = false;
      setStatus(saveGuestTree(tree) ? 'saved' : 'error');
      return;
    }
    const t = setTimeout(() => {
      dirty.current = false;
      saveTree(tree)
        .then(() => setStatus('saved'))
        .catch(() => { dirty.current = true; setStatus('error'); });
    }, 400);
    return () => clearTimeout(t);
  }, [tree, isGuest]);

  // save anything unsaved when the tab closes or the user logs out
  useEffect(() => {
    const flush = (keepalive) => {
      if (!dirty.current || !latest.current) return;
      dirty.current = false;
      if (isGuest) saveGuestTree(latest.current);
      else saveTree(latest.current, keepalive).catch(() => {});
    };
    const onHide = () => flush(true);
    window.addEventListener('pagehide', onHide);
    return () => { window.removeEventListener('pagehide', onHide); flush(false); };
  }, [isGuest]);

  const commit = (fn) => {
    const next = structuredClone(tree);
    const result = fn(next);
    hist.current.push(tree);
    if (hist.current.length > 40) hist.current.shift();
    dirty.current = true;
    latest.current = next;
    setTree(next);
    return { next, result };
  };
  const undo = () => {
    const prev = hist.current.pop();
    if (!prev) return null;
    dirty.current = true;
    latest.current = prev;
    setTree(prev);
    return prev;
  };
  const reset = (t) => { hist.current = []; dirty.current = true; latest.current = t; setTree(t); };

  return { tree, status, loadError, commit, undo, reset };
}