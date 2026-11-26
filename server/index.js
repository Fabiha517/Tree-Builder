import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, init } from './db.js';
import { weakPassword } from './password.js';
const SECRET = process.env.JWT_SECRET;
if (!SECRET || !process.env.DATABASE_URL) {
  console.error('Missing DATABASE_URL or JWT_SECRET in server/.env');
  process.exit(1);
}
const prod = process.env.NODE_ENV === 'production';
const COOKIE = 'ft_session';
const UUID = /^[0-9a-f-]{36}$/i;

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);   // async errors in Express 4
const bad = (res, code, error) => res.status(code).json({ error });

const setSession = (res, id) =>
  res.cookie(COOKIE, jwt.sign({ sub: id }, SECRET, { expiresIn: '30d' }), {
    httpOnly: true, sameSite: 'lax', secure: prod, maxAge: 30 * 24 * 3600 * 1000,
  });

const requireUser = (req, res, next) => {
  try { req.uid = jwt.verify(req.cookies[COOKIE], SECRET).sub; next(); }
  catch { bad(res, 401, 'Please log in.'); }
};

// simple brute-force guard: 20 attempts per 15 minutes per IP
const hits = new Map();
const limit = (req, res, next) => {
  const now = Date.now();
  let h = hits.get(req.ip);
  if (!h || h.t < now) { h = { n: 0, t: now + 15 * 60 * 1000 }; hits.set(req.ip, h); }
  if (++h.n > 20) return bad(res, 429, 'Too many attempts. Try again in a few minutes.');
  next();
};

/* ---------- accounts ---------- */
app.post('/api/auth/register', limit, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  const email = String(req.body.email || '').trim().toLowerCase().slice(0, 200);
  const pw = String(req.body.password || '');
  if (!name) return bad(res, 400, 'Please enter your name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad(res, 400, 'Please enter a valid email address.');
const weak = weakPassword(pw, email, name);
   if (weak) return bad(res, 400, weak);

  const hash = await bcrypt.hash(pw, 10);
  try {
    const { rows } = await pool.query(
      'INSERT INTO users(email, name, password_hash) VALUES($1,$2,$3) RETURNING id, email, name', [email, name, hash]);
    setSession(res, rows[0].id);
    res.json({ user: rows[0] });
  } catch (e) {
    if (e.code === '23505') return bad(res, 409, 'An account with this email already exists. Try logging in.');
    throw e;
  }
}));

app.post('/api/auth/login', limit, wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const pw = String(req.body.password || '');
  const { rows } = await pool.query('SELECT id, email, name, password_hash FROM users WHERE email=$1', [email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(pw, u.password_hash))) return bad(res, 401, 'Wrong email or password.');
  setSession(res, u.id);
  res.json({ user: { id: u.id, email: u.email, name: u.name } });
}));

app.post('/api/auth/logout', (req, res) => { res.clearCookie(COOKIE); res.json({ ok: true }); });

app.get('/api/me', wrap(async (req, res) => {
  try {
    const id = jwt.verify(req.cookies[COOKIE], SECRET).sub;
    const { rows } = await pool.query('SELECT id, email, name FROM users WHERE id=$1', [id]);
    res.json({ user: rows[0] || null });
  } catch { res.json({ user: null }); }
}));

/* ---------- the user's tree: one per account, created the first time it is needed ---------- */
const validTree = (t) =>
  t && typeof t.people === 'object' && t.people && !Array.isArray(t.people) && Array.isArray(t.par) && Array.isArray(t.pt);

async function myTree(uid) {
  const found = await pool.query(
    'SELECT id, name, data FROM trees WHERE owner_id=$1 ORDER BY updated_at DESC LIMIT 1', [uid]);
  if (found.rows[0]) return found.rows[0];
  const made = await pool.query(
    "INSERT INTO trees(owner_id, name) VALUES($1, 'My family tree') RETURNING id, name, data", [uid]);
  return made.rows[0];
}

app.get('/api/tree', requireUser, wrap(async (req, res) => {
  res.json(await myTree(req.uid));
}));

app.put('/api/tree', requireUser, wrap(async (req, res) => {
  if (!validTree(req.body.data)) return bad(res, 400, 'Invalid tree.');
  const t = await myTree(req.uid);
  await pool.query('UPDATE trees SET data=$1::jsonb, updated_at=now() WHERE id=$2 AND owner_id=$3',
    [JSON.stringify(req.body.data), t.id, req.uid]);
  res.json({ ok: true });
}));

/* ---------- serve the built site (npm run build, then npm start) ---------- */
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => { console.error(err); bad(res, 500, 'Something went wrong on the server.'); });

init()
  .then(() => app.listen(process.env.PORT || 4000, () => console.log('Server running on http://localhost:' + (process.env.PORT || 4000))))
  .catch((e) => { console.error('Database error:', e.message); process.exit(1); });