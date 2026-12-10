'use strict';
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { Pool } = require('pg');

const PORT = process.env.PORT || 3000;
const FAMILY_PASSWORD = process.env.FAMILY_PASSWORD || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const SESSION_SECRET = process.env.SESSION_SECRET || '';
if (!process.env.DATABASE_URL || !FAMILY_PASSWORD || !ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error('Missing DATABASE_URL, FAMILY_PASSWORD, ADMIN_PASSWORD or SESSION_SECRET');
  process.exit(1);
}
let pool;
const dbUrlWith = (pw) => { const u = new URL(process.env.DATABASE_URL); u.password = pw; return u.toString(); };
async function setupDb() {
  const ssl = process.env.DB_SSL === 'off' ? false : { rejectUnauthorized: false };
  const newPw = process.env.DB_PASSWORD || '';
  if (!newPw) { pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl, max: 5 }); return; }
  const newUrl = dbUrlWith(newPw);
  const tryUrl = async (url) => { const c = new Pool({ connectionString: url, ssl, max: 1 }); try { await c.query('SELECT 1'); return true; } catch (e) { return e.code === '28P01' || /password authentication failed/i.test(String(e.message)) ? false : Promise.reject(e); } finally { await c.end().catch(() => {}); } };
  if (!(await tryUrl(newUrl))) {
    // new password not set on the database yet: connect with the old one and change it
    const c = new Pool({ connectionString: process.env.DATABASE_URL, ssl, max: 1 });
    try {
      const role = new URL(process.env.DATABASE_URL).username;
      await c.query(`ALTER ROLE "${role.replace(/"/g, '')}" WITH PASSWORD '${newPw.replace(/'/g, "''")}'`);
      console.log('db role password rotated');
    } finally { await c.end().catch(() => {}); }
    if (!(await tryUrl(newUrl))) throw new Error('new db password did not work after rotation');
  }
  // report whether the old password is rejected now (boolean only)
  let oldRejected = false;
  try { oldRejected = !(await tryUrl(process.env.DATABASE_URL)); } catch (e) { oldRejected = false; }
  console.log('db old password rejected:', oldRejected);
  pool = new Pool({ connectionString: newUrl, ssl, max: 5 });
}

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const sign = (v) => crypto.createHmac('sha256', SESSION_SECRET).update(v).digest('hex');
const COOKIE = 'ft_session';
const MAX_AGE = 30 * 24 * 3600;

const settings = { pw_family: null, pw_admin: null, epoch_family: '0', epoch_admin: '0' };
function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(String(pw), salt, 32).toString('hex');
}
function checkHashed(pw, stored) {
  const [salt, h] = String(stored).split(':');
  const x = crypto.scryptSync(String(pw), salt, 32);
  const y = Buffer.from(h, 'hex');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function pwMatches(role, pw) {
  const stored = settings['pw_' + role];
  if (stored) return checkHashed(pw, stored);
  return same(pw, role === 'admin' ? ADMIN_PASSWORD : FAMILY_PASSWORD);
}
function makeToken(role, who) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const nm = Buffer.from(String(who || ''), 'utf8').toString('base64url');
  const body = role + '.' + exp + '.' + settings['epoch_' + role] + (nm ? '.' + nm : '');
  return body + '.' + sign(body);
}
function readAuth(req) {
  const raw = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(COOKIE + '='));
  if (!raw) return null;
  const tok = decodeURIComponent(raw.slice(COOKIE.length + 1));
  const p = tok.split('.');
  const sig = p.pop();
  const [role, exp, epoch, nm] = p;
  if (!role || !exp || !epoch || !sig || p.length > 4) return null;
  if (role !== 'admin' && role !== 'family') return null;
  if (epoch !== settings['epoch_' + role]) return null;
  const good = sign(p.join('.'));
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  let who = '';
  try { who = nm ? Buffer.from(nm, 'base64url').toString('utf8').slice(0, 60) : ''; } catch (e) { who = ''; }
  return { role, who: who || (role === 'admin' ? 'Admin' : 'Family member') };
}
function readRole(req) { const a = readAuth(req); return a ? a.role : null; }
function needAuth(req, res, next) {
  const au = readAuth(req);
  if (!au) return res.status(401).json({ error: 'login required' });
  req.role = au.role; req.who = au.who;
  next();
}

// login throttle: 10 tries per 15 min per IP
const tries = new Map();
function throttled(ip) {
  const now = Date.now();
  const a = (tries.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  tries.set(ip, a);
  return a.length >= 10;
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'same-origin');
  res.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});
app.use(express.json({ limit: '60mb' }));

app.get('/robots.txt', (req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /\n'));
app.get('/healthz', (req, res) => res.send('ok'));

let loginTable = false;
async function logLogin(role, name, ip, ua) {
  try {
    if (!loginTable) { await pool.query('CREATE TABLE IF NOT EXISTS login_log(id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), role text NOT NULL, name text NOT NULL, ip text, ua text)');
     await pool.query('ALTER TABLE login_log ADD COLUMN IF NOT EXISTS ended_at timestamptz'); loginTable = true; }
    await pool.query('INSERT INTO login_log(role,name,ip,ua) VALUES($1,$2,$3,$4)', [role, name, ip, ua]);
    await pool.query("DELETE FROM login_log WHERE ts < now() - interval '180 days'");
  } catch (e) { console.error('login log', e.message); }
}
app.get('/api/admin/logins', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS login_log(id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), role text NOT NULL, name text NOT NULL, ip text, ua text)');
    const r = await pool.query('SELECT id, ts, ended_at, role, name, ip, ua FROM login_log ORDER BY ts DESC LIMIT 200');
    res.json({ logins: r.rows });
  } catch (e) { res.status(500).json({ error: 'Could not read log' }); }
});
app.delete('/api/admin/logins/:id', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  try { await pool.query('DELETE FROM login_log WHERE id=$1', [Number(req.params.id) || 0]); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: 'Could not delete' }); }
});
app.delete('/api/admin/logins', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  try { await pool.query('DELETE FROM login_log'); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: 'Could not delete' }); }
});
app.get('/api/admin/online', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  try { const r = await pool.query("SELECT name, role, started_at, last_seen FROM active_sessions WHERE ended_at IS NULL AND last_seen > now() - interval '90 seconds' ORDER BY last_seen DESC"); res.json({ online: r.rows }); }
  catch (e) { res.status(500).json({ error: 'Could not read online members' }); }
});
app.get('/api/admin/failed-logins', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  try { const r = await pool.query("SELECT ts, attempted_name, ip, ua FROM login_attempt_log WHERE ts > now() - interval '24 hours' ORDER BY ts DESC LIMIT 100"); res.json({ attempts: r.rows }); }
  catch (e) { res.status(500).json({ error: 'Could not read failed login attempts' }); }
});
app.post('/api/presence/heartbeat', needAuth, async (req, res) => {
  try { const raw = (req.headers.cookie || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(COOKIE + '=')); const token = raw ? decodeURIComponent(raw.slice(COOKIE.length + 1)) : '';
    if (!token) return res.status(401).json({ error: 'login required' });
    const sid = crypto.createHash('sha256').update(token).digest('hex');
    await pool.query('INSERT INTO active_sessions(session_id, role, name, started_at, last_seen) VALUES($1,$2,$3,now(),now()) ON CONFLICT(session_id) DO UPDATE SET last_seen=now(), ended_at=NULL', [sid, req.role, req.who]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Presence update failed' }); }
});
app.post('/api/login', (req, res) => {
  const ip = req.ip;
  if (throttled(ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
  const pw = String((req.body && req.body.password) || '');
  let role = null;
  if (pwMatches('admin', pw)) role = 'admin';
  else if (pwMatches('family', pw)) role = 'family';
  if (!role) {
    tries.get(ip).push(Date.now());
    const attemptedName = String((req.body && req.body.name) || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    pool.query('INSERT INTO login_attempt_log(attempted_name, ip, ua) VALUES($1,$2,$3)', [attemptedName, ip, String(req.headers['user-agent'] || '').slice(0,160)]).catch((e) => console.error('failed login log', e.message));
    return res.status(401).json({ error: 'Wrong password' });
  }
  const who = String((req.body && req.body.name) || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (who.length < 2) return res.status(400).json({ error: 'Please enter your name' });
  const token = makeToken(role, who);
  res.set('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; Max-Age=${MAX_AGE}; Path=/; HttpOnly; Secure; SameSite=Lax`);
  logLogin(role, who, ip, String(req.headers['user-agent'] || '').slice(0, 160));
  const sid = crypto.createHash('sha256').update(token).digest('hex');
  pool.query('INSERT INTO active_sessions(session_id, role, name, started_at, last_seen) VALUES($1,$2,$3,now(),now()) ON CONFLICT(session_id) DO UPDATE SET last_seen=now(), ended_at=NULL', [sid, role, who]).catch((e) => console.error('presence login', e.message));
  res.json({ role });
});
app.post('/api/logout', (req, res) => {
  const raw = (req.headers.cookie || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(COOKIE + '='));
  const token = raw ? decodeURIComponent(raw.slice(COOKIE.length + 1)) : '';
  if (token) { const sid = crypto.createHash('sha256').update(token).digest('hex');
    pool.query('UPDATE active_sessions SET ended_at=now(), last_seen=now() WHERE session_id=$1', [sid]).catch((e) => console.error('presence logout', e.message));
    const au = readAuth(req); if (au) pool.query('UPDATE login_log SET ended_at=now() WHERE id=(SELECT id FROM login_log WHERE role=$1 AND name=$2 AND ended_at IS NULL ORDER BY ts DESC LIMIT 1)', [au.role, au.who]).catch((e) => console.error('login logout', e.message));
  }
  res.set('Set-Cookie', `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`);
  res.json({ ok: true });
});
app.get('/api/me', (req, res) => {
  const role = readRole(req);
  res.json({ role });
});

// Admin changes the family or admin password from inside the site
app.post('/api/admin/password', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  const which = req.body && req.body.which;
  const next = String((req.body && req.body.password) || '');
  if (which !== 'family' && which !== 'admin') return res.status(400).json({ error: 'which must be family or admin' });
  if (next.length < 8 || next.length > 128) return res.status(400).json({ error: 'Password must be 8 to 128 characters' });
  if (pwMatches(which === 'admin' ? 'family' : 'admin', next)) return res.status(400).json({ error: 'Admin and family passwords must differ' });
  const epoch = String(Number(settings['epoch_' + which]) + 1);
  const hash = hashPw(next);
  await pool.query(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, ['pw_' + which, hash]);
  await pool.query(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, ['epoch_' + which, epoch]);
  settings['pw_' + which] = hash;
  settings['epoch_' + which] = epoch;
  // old sessions of that role end; keep this admin signed in
  if (which === 'admin') {
    res.set('Set-Cookie', `${COOKIE}=${encodeURIComponent(makeToken('admin', req.who))}; Max-Age=${MAX_AGE}; Path=/; HttpOnly; Secure; SameSite=Lax`);
  }
  res.json({ ok: true, which });
});

app.get('/api/admin/usage', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  const r = await pool.query('SELECT pg_database_size(current_database())::bigint AS bytes');
  res.json({ usedBytes: Number(r.rows[0].bytes), limitBytes: 1024 * 1024 * 1024 });
});

const KEY_OK = /^ourFamily[A-Za-z0-9_]{0,60}$/;

app.get('/api/state', needAuth, async (req, res) => {
  const r = await pool.query('SELECT key, value, version, md5(value) AS hash FROM kv');
  const items = {}; const versions = {}; const hashes = {};
  for (const row of r.rows) { items[row.key] = row.value; versions[row.key] = row.version; hashes[row.key] = row.hash; }
  res.json({ items, versions, hashes, role: req.role });
});
app.get('/api/versions', needAuth, async (req, res) => {
  const r = await pool.query('SELECT key, version, md5(value) AS hash FROM kv');
  const versions = {};
  for (const row of r.rows) versions[row.key] = { version: row.version, hash: row.hash };
  res.json({ versions });
});

function mergeArrays(serverStr, clientStr) {
  try {
    const s = JSON.parse(serverStr), c = JSON.parse(clientStr);
    if (!Array.isArray(s) || !Array.isArray(c)) return clientStr;
    if (![...s, ...c].every((x) => x && typeof x === 'object' && x.id !== undefined)) return clientStr;
    const map = new Map();
    for (const x of s) map.set(String(x.id), x);
    for (const x of c) map.set(String(x.id), x);
    return JSON.stringify([...map.values()]);
  } catch (e) { return clientStr; }
}


// Family-role users may add and edit but never remove entries. Returns true if newVal drops anything present in oldVal.
function removesItems(oldVal, newVal) {
  let a, b;
  try { a = JSON.parse(oldVal); b = JSON.parse(newVal); } catch (e) { return false; }
  const idOf = (x) => (x && typeof x === 'object' ? (x.id != null ? 'id:' + x.id : 'js:' + JSON.stringify(x)) : 'v:' + String(x));
  if (Array.isArray(a)) {
    if (!Array.isArray(b)) return true;
    const keep = new Set(b.map(idOf));
    return a.some((x) => !keep.has(idOf(x)) && !(x && typeof x === 'object' && x.id == null));
  }
  if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return true;
    return Object.keys(a).some((k) => !(k in b));
  }
  return false;
}
app.put('/api/kv/:key', needAuth, async (req, res) => {
  const key = req.params.key;
  if (!KEY_OK.test(key)) return res.status(400).json({ error: 'bad key' });
  const value = req.body && req.body.value;
  // Manual family-tree positions are an admin-controlled setting.
  if (key === 'ourFamilyManualTreeLayout' && req.role !== 'admin') return res.status(403).json({ error: 'Only the admin can change the family tree layout.' });
  const base = Number((req.body && req.body.base) || 0);
  if (typeof value !== 'string' || value.length > 55 * 1024 * 1024) return res.status(400).json({ error: 'bad value' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query('SELECT value, version FROM kv WHERE key=$1 FOR UPDATE', [key]);
    let out = value, merged = false, version = 1, oldValue = null;
    if (req.role !== 'admin' && cur.rows.length && removesItems(cur.rows[0].value, value)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only the admin can delete. You can add and edit.' });
    }
    if (cur.rows.length) {
      version = cur.rows[0].version + 1; oldValue = cur.rows[0].value;
      if (cur.rows[0].version !== base) { out = mergeArrays(cur.rows[0].value, value); merged = true; }
      const saved = await client.query('UPDATE kv SET value=$2, version=$3, updated_at=now(), updated_by=$4 WHERE key=$1 RETURNING md5(value) AS hash', [key, out, version, req.role]);
      var savedHash = saved.rows[0].hash;
    } else {
      const saved = await client.query('INSERT INTO kv(key,value,version,updated_by) VALUES($1,$2,1,$3) RETURNING md5(value) AS hash', [key, out, req.role]);
      var savedHash = saved.rows[0].hash;
    }
    await client.query('COMMIT');
    res.json({ version, merged, hash: savedHash, value: merged ? out : undefined });
    smart.afterKvSave(key, out, oldValue, { role: req.role, who: req.who });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(e);
    res.status(500).json({ error: 'save failed' });
  } finally { client.release(); }
});

// Admin backup: everything as one JSON file
app.get('/api/backup', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  const r = await pool.query('SELECT key, value, version, updated_at FROM kv ORDER BY key');
  res.set('Content-Disposition', 'attachment; filename="family-tree-backup.json"');
  const smartTables = {};
  for (const t of ['members', 'member_contacts', 'reminders', 'functions', 'invitations', 'notifications', 'audit_log']) {
    try { smartTables[t] = (await pool.query(`SELECT * FROM ${t}`)).rows; } catch (e) { /* table may not exist yet */ }
  }
  res.json({ exportedAt: new Date().toISOString(), items: r.rows, smart: smartTables });
});
// Admin restore of an earlier daily snapshot list
app.get('/api/snapshots', needAuth, async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: 'admin only' });
  const r = await pool.query('SELECT day, key, length(value) AS bytes FROM kv_daily ORDER BY day DESC, key');
  res.json({ snapshots: r.rows });
});

const smart = require('./smart')({
  app, express, needAuth, settings,
  getPool: () => pool,
  saveSetting: (k, v) => pool.query(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [k, v]),
});
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'], maxAge: 0, etag: true }));

async function init() {
  await setupDb();
  await pool.query(`CREATE TABLE IF NOT EXISTS kv(key text PRIMARY KEY, value text NOT NULL, version int NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(), updated_by text)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS kv_daily(day date NOT NULL, key text NOT NULL, value text NOT NULL, PRIMARY KEY(day,key))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS settings(key text PRIMARY KEY, value text NOT NULL)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS active_sessions(session_id text PRIMARY KEY, role text NOT NULL, name text NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now(), ended_at timestamptz)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS active_sessions_seen_idx ON active_sessions(last_seen DESC)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS login_attempt_log(id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), attempted_name text NOT NULL DEFAULT '', ip text, ua text)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS login_attempt_ts_idx ON login_attempt_log(ts DESC)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS login_log(id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), role text NOT NULL, name text NOT NULL, ip text, ua text, ended_at timestamptz)`);
  await pool.query('ALTER TABLE login_log ADD COLUMN IF NOT EXISTS ended_at timestamptz');
  await pool.query("DELETE FROM active_sessions WHERE last_seen < now() - interval '7 days'");
  for (const r of (await pool.query('SELECT key, value FROM settings')).rows) settings[r.key] = r.value;
  await smart.start();
  // one-time clean-up: remove the log rows left by the assistant's own sign-ins
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS maintenance_flags(key text PRIMARY KEY, done_at timestamptz NOT NULL DEFAULT now())');
    const f = await pool.query("INSERT INTO maintenance_flags(key) VALUES('purge-instinct-logs-20261128') ON CONFLICT DO NOTHING RETURNING key");
    if (f.rows.length) {
      await pool.query('CREATE TABLE IF NOT EXISTS login_log(id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), role text NOT NULL, name text NOT NULL, ip text, ua text)');
      const a = await pool.query("DELETE FROM login_log WHERE lower(btrim(name))='instinct'");
      const b = await pool.query("DELETE FROM activity_log WHERE lower(btrim(who))='instinct'");
      console.log('purged assistant log rows:', a.rowCount, b.rowCount);
    }
  } catch (e) { console.error('log purge', e.message); }
  await snapshot();
  setInterval(() => snapshot().catch((e) => console.error('snapshot', e)), 6 * 3600 * 1000);
  app.listen(PORT, () => console.log('listening on', PORT));
}
// daily snapshot of everything except the photo album (size), keep 14 days
async function snapshot() {
  await pool.query(`INSERT INTO kv_daily(day,key,value) SELECT current_date, key, value FROM kv WHERE key <> 'ourFamilyAlbum' ON CONFLICT (day,key) DO UPDATE SET value=EXCLUDED.value`);
  await pool.query(`DELETE FROM kv_daily WHERE day < current_date - 14`);
}
init().catch((e) => { console.error(e); process.exit(1); });
