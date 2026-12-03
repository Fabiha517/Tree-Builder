async function req(method, url, body, keepalive) {
  const r = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    keepalive,
  });
  let j = null;
  try { j = await r.json(); } catch { /* no body */ }
  if (!r.ok) { const e = new Error((j && j.error) || 'Something went wrong.'); e.status = r.status; throw e; }
  return j;
}

export const me = () => req('GET', '/api/me').then((j) => j.user);
export const register = (b) => req('POST', '/api/auth/register', b).then((j) => j.user);
export const login = (b) => req('POST', '/api/auth/login', b).then((j) => j.user);
export const logout = () => req('POST', '/api/auth/logout');

export const getTree = () => req('GET', '/api/tree');
export const saveTree = (data, keepalive) => req('PUT', '/api/tree', { data }, keepalive);

export async function uploadPhoto(blob) {
  const r = await fetch('/api/photos', {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'image/jpeg' },
    body: blob,
  });
  let j = null;
  try { j = await r.json(); } catch { /* no body */ }
  if (!r.ok) { const e = new Error((j && j.error) || 'Could not upload photo.'); e.status = r.status; throw e; }
  return j;
}