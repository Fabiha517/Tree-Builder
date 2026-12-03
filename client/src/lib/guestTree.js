import { empty } from './treeOps.js';

const KEY = 'ft_guest_tree';
const SKIP_PREFIX = 'ft_guest_skip_';

export function isValidTree(t) {
  return Boolean(
    t && typeof t === 'object' && typeof t.people === 'object' && t.people && !Array.isArray(t.people)
      && Array.isArray(t.par) && Array.isArray(t.pt)
  );
}

export function loadGuestTree() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw);
    return isValidTree(parsed) ? parsed : empty();
  } catch {
    return empty();
  }
}

export function saveGuestTree(tree) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tree));
    return true;
  } catch {
    return false;
  }
}

export function clearGuestTree() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function hasGuestTree() {
  return Object.keys(loadGuestTree().people).length > 0;
}

function hashTree(tree) {
  const s = JSON.stringify(tree);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function isGuestImportDismissed(userId, tree) {
  try { return localStorage.getItem(SKIP_PREFIX + userId) === hashTree(tree); }
  catch { return false; }
}

export function dismissGuestImport(userId, tree) {
  try { localStorage.setItem(SKIP_PREFIX + userId, hashTree(tree)); } catch { /* ignore */ }
}
