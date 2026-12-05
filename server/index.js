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
app.set('trust proxy', 1);
app.get('/healthz', (req, res) => {
  res.status(200).send('OK');
});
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
  const treeName = typeof req.body.data.name === 'string' && req.body.data.name.trim()
    ? req.body.data.name.trim().slice(0, 120)
    : t.name;
  await pool.query('UPDATE trees SET name=$1, data=$2::jsonb, updated_at=now() WHERE id=$3 AND owner_id=$4',
    [treeName, JSON.stringify(req.body.data), t.id, req.uid]);
  res.json({ ok: true });
}));

/* ---------- person photographs (authenticated only) ---------- */
function detectImageMime(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return '';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return '';
}

app.post(
  '/api/photos',
  requireUser,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '2mb' }),
  wrap(async (req, res) => {
    const mime = detectImageMime(req.body);
    if (!mime) return bad(res, 400, 'Please upload a valid JPEG, PNG, or WebP image.');
    const { rows } = await pool.query(
      'INSERT INTO photos(owner_id, mime, bytes) VALUES($1, $2, $3) RETURNING id',
      [req.uid, mime, req.body]
    );
    const id = rows[0].id;
    res.json({ id, url: `/api/photos/${id}` });
  })
);

app.get('/api/photos/:id', requireUser, wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) return bad(res, 404, 'Photo not found.');
  const { rows } = await pool.query('SELECT mime, bytes FROM photos WHERE id=$1 AND owner_id=$2', [req.params.id, req.uid]);
  if (!rows[0]) return bad(res, 404, 'Photo not found.');
  res.setHeader('Content-Type', rows[0].mime);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.send(rows[0].bytes);
}));

app.delete('/api/photos/:id', requireUser, wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) return bad(res, 404, 'Photo not found.');
  await pool.query('DELETE FROM photos WHERE id=$1 AND owner_id=$2', [req.params.id, req.uid]);
  res.json({ ok: true });
}));

/* ---------- serve the built site (npm run build, then npm start) ---------- */
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  if (err && (err.status === 413 || err.type === 'entity.too.large')) return bad(res, 413, 'Image is too large (max 2 MB).');
  console.error(err);
  bad(res, 500, 'Something went wrong on the server.');
});

const PORT = process.env.PORT || 4000;

init()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((e) => {
    console.error('Database error:', e.message);
    process.exit(1);
  });
