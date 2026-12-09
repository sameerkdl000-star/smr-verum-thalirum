'use strict';
// Smart Family platform backend: relational tables beside the existing JSON blobs.
// Existing blobs (ourFamily* keys) stay the source for members, albums, stories and events.
// This module projects members into real tables, keeps reminders in sync, runs the scheduler,
// and serves invitations, notifications, contacts, dashboard, celebrations, maps config and audit APIs.
const crypto = require('crypto');

const TZ = 'Asia/Kolkata';
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => { console.error('smart error', e); if (!res.headersSent) res.status(500).json({ error: 'server error' }); });
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const uid = () => crypto.randomBytes(9).toString('base64url');

// ---------- dates ----------
function parseDMY(s) {
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(String(s || '').trim());
  if (!m) return null;
  const d = +m[1], mo = +m[2], y = +m[3];
  if (y < 1000 || y > 2200 || mo < 1 || mo > 12 || d < 1) return null;
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (d > dim) return null;
  return { d, m: mo, y };
}
function todayIST() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const [y, m, d] = p.split('-').map(Number);
  return { y, m, d };
}
const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
function occurrence(rem, year) {
  let d = rem.day;
  if (rem.month === 2 && d === 29 && !isLeap(year)) d = 28;
  return { y: year, m: rem.month, d };
}
// next occurrence on/after today. Non-repeating reminders have one fixed year.
function nextOccurrence(rem, today) {
  const tn = dayNum(today.y, today.m, today.d);
  if (!rem.repeat_annual && rem.year) {
    const o = occurrence(rem, rem.year);
    const n = dayNum(o.y, o.m, o.d);
    return n >= tn ? { ...o, daysUntil: n - tn } : null;
  }
  for (const y of [today.y, today.y + 1]) {
    const o = occurrence(rem, y);
    const n = dayNum(o.y, o.m, o.d);
    if (n >= tn) return { ...o, daysUntil: n - tn };
  }
  return null;
}
const pad = (n) => String(n).padStart(2, '0');
const iso = (o) => `${o.y}-${pad(o.m)}-${pad(o.d)}`;

// ---------- structured address helpers ----------
function composeAddress(parts) {
  if (!parts || typeof parts !== 'object') return '';
  const houseName = String(parts.houseName || '').trim();
  const street = String(parts.street || '').trim();
  const landmark = String(parts.landmark || '').trim();
  const city = String(parts.city || '').trim();
  const district = String(parts.district || '').trim();
  const state = String(parts.state || '').trim();
  const pincode = String(parts.pincode || '').trim();
  const country = String(parts.country || '').trim();

  const segments = [];
  if (houseName) segments.push(houseName);
  if (street && street.toLowerCase() !== houseName.toLowerCase()) segments.push(street);
  if (landmark) segments.push(`Near ${landmark.replace(/^near\s+/i, '')}`);
  if (city && !segments.some((s) => s.toLowerCase() === city.toLowerCase())) segments.push(city);
  if (district && district.toLowerCase() !== city.toLowerCase()) segments.push(district);
  if (state && pincode) segments.push(`${state} - ${pincode}`);
  else if (state) segments.push(state);
  else if (pincode) segments.push(pincode);
  if (country) segments.push(country);

  if (segments.length) return segments.join(', ').slice(0, 400);
  return String(parts.address || '').trim().slice(0, 400);
}

function parseCoord(v, min, max) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 1e6) / 1e6;
}

function sanitizeCelebrationPrefs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { disabledIds: [], customDates: {}, islamicOffsetDays: 0 };
  }
  const disabledIds = Array.isArray(raw.disabledIds)
    ? [...new Set(raw.disabledIds.map((id) => str(id, 60)).filter(Boolean))].slice(0, 50)
    : [];
  const customDates = {};
  if (raw.customDates && typeof raw.customDates === 'object' && !Array.isArray(raw.customDates)) {
    for (const [k, v] of Object.entries(raw.customDates)) {
      const ck = str(k, 50);
      const cv = typeof v === 'string' ? v.trim() : '';
      if (/^[a-z0-9_]{1,50}$/i.test(ck) && /^\d{4}-\d{2}-\d{2}$/.test(cv)) {
        const dt = new Date(cv + 'T12:00:00Z');
        if (!isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === cv) {
          customDates[ck] = cv;
        }
      }
    }
  }
  const imageOverrides = {};
  if (raw.imageOverrides && typeof raw.imageOverrides === 'object' && !Array.isArray(raw.imageOverrides)) {
    for (const [k, v] of Object.entries(raw.imageOverrides).slice(0, 300)) {
      const ck = str(k, 80);
      if (/^[a-z0-9_:-]{1,80}$/i.test(ck) && typeof v === 'string' && (v.startsWith('data:image/') || /^https:\/\//i.test(v)) && v.length <= 5500000) imageOverrides[ck] = v;
    }
  }
  const off = Number(raw.islamicOffsetDays || 0);
  const islamicOffsetDays = Number.isFinite(off) ? Math.max(-3, Math.min(3, Math.round(off))) : 0;
  return { disabledIds, customDates, islamicOffsetDays, imageOverrides };
}

// ---------- member graph ----------
function buildGraph(list) {
  const byId = new Map(list.map((p) => [String(p.id), p]));
  const memo = new Map();
  function root(id, seen = new Set()) {
    if (memo.has(id)) return memo.get(id);
    const p = byId.get(id);
    if (!p || seen.has(id)) return { root: id, depth: 0 };
    seen.add(id);
    const parent = byId.get(String(p.father || '')) ? String(p.father) : (byId.get(String(p.mother || '')) ? String(p.mother) : '');
    let r;
    if (!parent) {
      // a married-in spouse belongs to the partner's branch and generation
      const sp = byId.get(String(p.spouse || ''));
      if (sp && !seen.has(String(sp.id)) && (sp.father || sp.mother)) r = root(String(sp.id), seen);
      else if (sp && !(sp.father || sp.mother) && String(sp.id) !== id && (String(p.gender).toLowerCase().startsWith('f') && !String(sp.gender).toLowerCase().startsWith('f') || (String(p.gender).toLowerCase() === String(sp.gender).toLowerCase() && String(sp.id) < id))) r = { root: String(sp.id), depth: 0 };
      else r = { root: id, depth: 0 };
    } else {
      const up = root(parent, seen);
      r = { root: up.root, depth: up.depth + 1 };
    }
    memo.set(id, r);
    return r;
  }
  return { byId, info: (id) => root(String(id)) };
}

// ---------- module ----------
module.exports = function mountSmart({ app, getPool, needAuth, settings, saveSetting, express }) {
  const q = (text, params) => getPool().query(text, params);
  const adminOnly = (req, res, next) => (req.role === 'admin' ? next() : res.status(403).json({ error: 'admin only' }));
  const ACT = { 'function.create': ['added a function', 'title'], 'function.update': ['edited a function', 'title'], 'function.delete': ['removed a function', 'title'], 'reminder.create': ['added a reminder', 'title'], 'reminder.delete': ['removed a reminder', ''], 'announcement': ['sent an announcement', 'title'] };
  const activity = (who, role, text, label) =>
    q('INSERT INTO activity_log(who, role, text, label) VALUES($1,$2,$3,$4)', [String(who || '').slice(0, 60), role || '', text, String(label || '').slice(0, 120)]).catch((e) => console.error('activity', e.message));
  const audit = (roleArg, action, entity, entityId, detail) => {
    let role = roleArg;
    if (roleArg && typeof roleArg === 'object') { role = roleArg.role; if (ACT[action]) activity(roleArg.who, roleArg.role, ACT[action][0], ACT[action][1] ? (detail || {})[ACT[action][1]] : ''); }
    return q('INSERT INTO audit_log(role, action, entity, entity_id, detail) VALUES($1,$2,$3,$4,$5)', [role || 'system', action, entity || '', entityId || '', JSON.stringify(detail || {})]).catch((e) => console.error('audit', e.message));
  };

  // ----- schema -----
  async function ensureSchema() {
    const stmts = [
      `CREATE TABLE IF NOT EXISTS members(
        id text PRIMARY KEY, name text NOT NULL, nickname text NOT NULL DEFAULT '', gender text NOT NULL DEFAULT '',
        birth_text text NOT NULL DEFAULT '', wedding_text text NOT NULL DEFAULT '', engagement_text text NOT NULL DEFAULT '',
        death_text text NOT NULL DEFAULT '', living boolean NOT NULL DEFAULT true, blood_group text NOT NULL DEFAULT '',
        father text, mother text, spouse text, branch_key text NOT NULL DEFAULT '', branch_label text NOT NULL DEFAULT '',
        generation int NOT NULL DEFAULT 1, has_photo boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE EXTENSION IF NOT EXISTS pg_trgm`,
      `CREATE INDEX IF NOT EXISTS members_search_idx ON members USING gin ((lower(name || ' ' || nickname)) gin_trgm_ops)`,
      `CREATE INDEX IF NOT EXISTS members_branch_idx ON members(branch_key, generation)`,
      `CREATE TABLE IF NOT EXISTS member_contacts(
        member_id text PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
        mobile text NOT NULL DEFAULT '', whatsapp text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '',
        facebook text NOT NULL DEFAULT '', address text NOT NULL DEFAULT '', private boolean NOT NULL DEFAULT false,
        updated_at timestamptz NOT NULL DEFAULT now())`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS mobile2 text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS instagram text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS house_name text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS street text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS landmark text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS district text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS pincode text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS place_id text NOT NULL DEFAULT ''`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS lat double precision`,
      `ALTER TABLE member_contacts ADD COLUMN IF NOT EXISTS lng double precision`,
      `CREATE TABLE IF NOT EXISTS reminders(
        id text PRIMARY KEY, member_id text REFERENCES members(id) ON DELETE CASCADE,
        category text NOT NULL CHECK (category IN ('birthday','wedding','engagement','other')),
        title text NOT NULL, month int NOT NULL CHECK (month BETWEEN 1 AND 12), day int NOT NULL CHECK (day BETWEEN 1 AND 31),
        year int, repeat_annual boolean NOT NULL DEFAULT true, days_before int[] NOT NULL DEFAULT '{1}',
        enabled boolean NOT NULL DEFAULT true, source text NOT NULL DEFAULT 'manual', note text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`,
      `ALTER TABLE reminders ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false`,
      `CREATE UNIQUE INDEX IF NOT EXISTS reminders_auto_uq ON reminders(member_id, category) WHERE source='auto'`,
      `CREATE UNIQUE INDEX IF NOT EXISTS reminders_manual_uq ON reminders(coalesce(member_id,''), category, lower(title), month, day) WHERE source='manual'`,
      `CREATE TABLE IF NOT EXISTS reminder_log(reminder_id text NOT NULL, occ_date date NOT NULL, days_before int NOT NULL, sent_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(reminder_id, occ_date, days_before))`,
      `CREATE TABLE IF NOT EXISTS functions(
        id text PRIMARY KEY, title text NOT NULL, category text NOT NULL DEFAULT 'Function', fdate date NOT NULL, ftime text NOT NULL DEFAULT '',
        venue text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', branch_keys text[] NOT NULL DEFAULT '{}',
        created_by text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE INDEX IF NOT EXISTS functions_date_idx ON functions(fdate)`,
      `CREATE TABLE IF NOT EXISTS invitations(
        id text PRIMARY KEY, function_id text NOT NULL REFERENCES functions(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE, token text NOT NULL UNIQUE,
        status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
        link_shared_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), responded_at timestamptz,
        UNIQUE(function_id, member_id))`,
      `CREATE TABLE IF NOT EXISTS notifications(
        id bigserial PRIMARY KEY, kind text NOT NULL, title text NOT NULL, body text NOT NULL DEFAULT '',
        ref_type text NOT NULL DEFAULT '', ref_id text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE INDEX IF NOT EXISTS notifications_created_idx ON notifications(created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS notification_reads(role text NOT NULL, notification_id bigint NOT NULL REFERENCES notifications(id) ON DELETE CASCADE, PRIMARY KEY(role, notification_id))`,
      `CREATE TABLE IF NOT EXISTS push_subscriptions(endpoint text PRIMARY KEY, role text NOT NULL, p256dh text NOT NULL, auth text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS audit_log(id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), role text NOT NULL, action text NOT NULL, entity text NOT NULL DEFAULT '', entity_id text NOT NULL DEFAULT '', detail jsonb NOT NULL DEFAULT '{}')`,
      `CREATE INDEX IF NOT EXISTS audit_ts_idx ON audit_log(ts DESC)`,
      `CREATE TABLE IF NOT EXISTS activity_log(id bigserial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), who text NOT NULL DEFAULT '', role text NOT NULL DEFAULT '', text text NOT NULL, label text NOT NULL DEFAULT '')`,
      `CREATE INDEX IF NOT EXISTS activity_ts_idx ON activity_log(ts DESC)`,
      // one-time safety copy of everything before the upgrade touched anything
      `CREATE TABLE IF NOT EXISTS kv_preupgrade AS SELECT * FROM kv`,
    ];
    for (const s of stmts) {
      try { await q(s); } catch (e) {
        if (/pg_trgm|members_search_idx/.test(s)) { console.error('trgm unavailable, using plain index', e.message); await q(`CREATE INDEX IF NOT EXISTS members_name_idx ON members(lower(name))`); }
        else throw e;
      }
    }
  }

  // ----- member projection + reminder sync -----
  async function syncMembersFromJson(jsonStr, role) {
    let list;
    try { list = JSON.parse(jsonStr); } catch (e) { return { skipped: 'bad json' }; }
    if (!Array.isArray(list)) return { skipped: 'not array' };
    list = list.filter((p) => p && typeof p === 'object' && p.id && typeof p.name === 'string' && p.name.trim());
    const g = buildGraph(list);
    const pool = getPool();
    const c = await pool.connect();
    const stats = { members: list.length, remindersAdded: 0, remindersUpdated: 0, remindersRemoved: 0 };
    try {
      await c.query('BEGIN');
      const ids = list.map((p) => String(p.id));
      for (const p of list) {
        const id = String(p.id);
        const inf = g.info(id);
        const rootP = g.byId.get(inf.root);
        const explicitBranch = str(p.branch, 80);
        const branchKey = explicitBranch ? 'b:' + explicitBranch.toLowerCase() : inf.root;
        const branchLabel = explicitBranch || (rootP ? rootP.name.trim() + ' branch' : 'Family');
        const gen = Number.isInteger(+p.generation) && +p.generation >= 1 && +p.generation <= 30 && p.generation !== '' ? +p.generation : inf.depth + 1;
        const living = p.livingStatus ? p.livingStatus !== 'Deceased' : !String(p.death || '').trim();
        await c.query(
          `INSERT INTO members(id,name,nickname,gender,birth_text,wedding_text,engagement_text,death_text,living,blood_group,father,mother,spouse,branch_key,branch_label,generation,has_photo,updated_at)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,now())
           ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,nickname=EXCLUDED.nickname,gender=EXCLUDED.gender,birth_text=EXCLUDED.birth_text,
             wedding_text=EXCLUDED.wedding_text,engagement_text=EXCLUDED.engagement_text,death_text=EXCLUDED.death_text,living=EXCLUDED.living,
             blood_group=EXCLUDED.blood_group,father=EXCLUDED.father,mother=EXCLUDED.mother,spouse=EXCLUDED.spouse,branch_key=EXCLUDED.branch_key,
             branch_label=EXCLUDED.branch_label,generation=EXCLUDED.generation,has_photo=EXCLUDED.has_photo,updated_at=now()`,
          [id, str(p.name, 120), str(p.nickname, 80), str(p.gender, 20), str(p.birth, 20), str(p.weddingDate, 20), str(p.engagementDate, 20), str(p.death, 20), living, str(p.bloodGroup, 6),
            ids.includes(String(p.father || '')) ? String(p.father) : null, ids.includes(String(p.mother || '')) ? String(p.mother) : null, ids.includes(String(p.spouse || '')) ? String(p.spouse) : null,
            branchKey, branchLabel, gen, !!p.photo]);
      }
      // members removed from the blob are removed from the index (cascades to contacts, reminders, invitations)
      if (ids.length) await c.query('DELETE FROM members WHERE NOT (id = ANY($1::text[]))', [ids]);

      // ---- reminder sync ----
      const want = new Map(); // key member|category -> {title, m, d, y}
      const add = (memberId, category, title, dt) => { if (dt) want.set(memberId + '|' + category, { memberId, category, title, month: dt.m, day: dt.d, year: dt.y }); };
      for (const p of list) {
        const id = String(p.id), name = p.name.trim();
        const living = p.livingStatus ? p.livingStatus !== 'Deceased' : !String(p.death || '').trim();
        if (living) add(id, 'birthday', `${name}'s birthday`, parseDMY(p.birth));
        const wd = parseDMY(p.weddingDate);
        if (wd) {
          // a married couple has one anniversary reminder, owned by the lower id
          const sp = g.byId.get(String(p.spouse || ''));
          let owner = id, title = `${name}'s wedding anniversary`;
          if (sp && String(sp.spouse || '') === id) {
            const spWd = parseDMY(sp.weddingDate);
            if (!spWd || (spWd.d === wd.d && spWd.m === wd.m && spWd.y === wd.y)) {
              owner = id < String(sp.id) ? id : String(sp.id);
              title = `${(id < String(sp.id) ? name : sp.name.trim())} & ${(id < String(sp.id) ? sp.name.trim() : name)} wedding anniversary`;
            }
          }
          add(owner, 'wedding', title, wd);
        }
        add(id, 'engagement', `${name}'s engagement anniversary`, parseDMY(p.engagementDate));
      }
      const have = (await c.query(`SELECT id, member_id, category, title, month, day, year, enabled, hidden FROM reminders WHERE source='auto'`)).rows;
      const haveKey = new Map(have.map((r) => [r.member_id + '|' + r.category, r]));
      for (const [k, w] of want) {
        const cur = haveKey.get(k);
        if (!cur) {
          await c.query(`INSERT INTO reminders(id,member_id,category,title,month,day,year,source) VALUES($1,$2,$3,$4,$5,$6,$7,'auto') ON CONFLICT DO NOTHING`, [uid(), w.memberId, w.category, w.title, w.month, w.day, w.year]);
          stats.remindersAdded++;
        } else if (cur.title !== w.title || cur.month !== w.month || cur.day !== w.day || cur.year !== w.year || !cur.enabled || cur.hidden) {
          // resurrect auto reminders that were soft-deleted/hidden: the date is back in the member data, so the reminder must live again
          await c.query('UPDATE reminders SET title=$2, month=$3, day=$4, year=$5, enabled=true, hidden=false, updated_at=now() WHERE id=$1', [cur.id, w.title, w.month, w.day, w.year]);
          stats.remindersUpdated++;
        }
      }
      for (const r of have) {
        if (!want.has(r.member_id + '|' + r.category)) {
          await c.query('DELETE FROM reminders WHERE id=$1', [r.id]);
          stats.remindersRemoved++;
        }
      }
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      console.error('member sync failed', e.message);
      return { error: e.message };
    } finally { c.release(); }
    if (stats.remindersAdded || stats.remindersUpdated || stats.remindersRemoved) await audit(role, 'reminders.sync', 'reminders', '', stats);
    return stats;
  }

  // Called by server.js after a blob is saved.
  const KV_KIND = { ourFamilyMembers: ['member', 'name'], ourFamilyStories: ['story', 'title'], ourFamilyAlbum: ['photo', 'title'], ourFamilyCustomEvents: ['event', 'name'], ourFamilyTimeline: ['timeline entry', 'title'] };
  async function logKvChanges(key, newValue, oldValue, who, role) {
    const k = KV_KIND[key]; if (!k || oldValue == null) return;
    let a, b; try { a = JSON.parse(oldValue); b = JSON.parse(newValue); } catch (e) { return; }
    if (!Array.isArray(a) || !Array.isArray(b)) return;
    const idf = (x) => String(x && (x.id != null ? x.id : x.name || x.title || ''));
    const old = new Map(a.map((x) => [idf(x), x])), cur = new Map(b.map((x) => [idf(x), x]));
    const lab = (x) => str((x && (x[k[1]] || x.caption || x.title || x.name)) || '', 100);
    const out = [];
    for (const [id, x] of cur) { if (!old.has(id)) out.push(['added a ' + k[0], lab(x)]); else if (JSON.stringify(old.get(id)) !== JSON.stringify(x)) out.push(['edited a ' + k[0], lab(x)]); }
    for (const [id, x] of old) if (!cur.has(id)) out.push(['removed a ' + k[0], lab(x)]);
    if (out.length > 8) { await activity(who, role, 'updated ' + out.length + ' ' + k[0] + 's', ''); return; }
    for (const [t, l] of out) await activity(who, role, t, l);
  }
  async function afterKvSave(key, newValue, oldValue, actor) {
    const role = actor && actor.role, who = actor && actor.who;
    try {
      await logKvChanges(key, newValue, oldValue, who, role);
      if (key === 'ourFamilyMembers') await syncMembersFromJson(newValue, role);
      if (key === 'ourFamilyStories') {
        const ids = (s) => { try { return new Set(JSON.parse(s).map((x) => String(x.id))); } catch (e) { return new Set(); } };
        const before = ids(oldValue || '[]');
        const arr = (() => { try { return JSON.parse(newValue); } catch (e) { return []; } })();
        const fresh = Array.isArray(arr) ? arr.filter((x) => x && x.id && !before.has(String(x.id))) : [];
        if (oldValue && fresh.length && fresh.length <= 5) for (const s of fresh) await notify('story', 'New family story', str(s.title, 120), 'story', String(s.id));
      }
      await audit(actor, 'data.save', 'kv', key, { bytes: newValue.length });
    } catch (e) { console.error('afterKvSave', e.message); }
  }

  // ----- notifications + push -----
  let webpush = null;
  async function initPush() {
    try { webpush = require('web-push'); } catch (e) { console.error('web-push not installed, in-app notifications only'); return; }
    if (!settings.vapid_pub || !settings.vapid_priv) {
      const k = webpush.generateVAPIDKeys();
      settings.vapid_pub = k.publicKey; settings.vapid_priv = k.privateKey;
      await saveSetting('vapid_pub', k.publicKey); await saveSetting('vapid_priv', k.privateKey);
    }
    webpush.setVapidDetails('mailto:family-tree@example.invalid', settings.vapid_pub, settings.vapid_priv);
  }
  async function notify(kind, title, body, refType, refId) {
    const r = await q('INSERT INTO notifications(kind,title,body,ref_type,ref_id) VALUES($1,$2,$3,$4,$5) RETURNING id', [kind, title, body || '', refType || '', refId || '']);
    if (webpush) {
      const subs = (await q('SELECT endpoint,p256dh,auth FROM push_subscriptions')).rows;
      const payload = JSON.stringify({ title, body: body || '', kind });
      for (const s of subs) {
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload).catch(async (e) => {
          if (e && (e.statusCode === 404 || e.statusCode === 410)) await q('DELETE FROM push_subscriptions WHERE endpoint=$1', [s.endpoint]).catch(() => {});
        });
      }
    }
    return r.rows[0].id;
  }

  // ----- scheduler -----
  async function runReminders() {
    // Keep the in-app Alerts history for seven days only; related read markers cascade automatically.
    await q(`DELETE FROM notifications WHERE created_at < now() - interval '7 days'`);
    const today = todayIST();
    const tn = dayNum(today.y, today.m, today.d);
    const rows = (await q(`SELECT r.*, m.birth_text FROM reminders r LEFT JOIN members m ON m.id=r.member_id WHERE r.enabled`)).rows;
    let sent = 0;
    for (const r of rows) {
      const offsets = [...new Set([0, ...(r.days_before || [])])];
      for (const off of offsets) {
        // find the occurrence that falls `off` days from today
        for (const y of [today.y, today.y + 1]) {
          const o = occurrence(r, y);
          if (!r.repeat_annual && r.year && o.y !== r.year) continue;
          if (dayNum(o.y, o.m, o.d) - off !== tn) continue;
          const ins = await q('INSERT INTO reminder_log(reminder_id, occ_date, days_before) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING 1', [r.id, iso(o), off]);
          if (!ins.rows.length) continue;
          let title = off === 0 ? `Today: ${r.title}` : `In ${off} day${off === 1 ? '' : 's'}: ${r.title}`;
          let body = '';
          if (r.category === 'birthday') { const by = parseDMY(r.birth_text); if (by && off === 0) body = `Turns ${o.y - by.y} today`; }
          if (r.category === 'wedding' || r.category === 'engagement') { if (r.year) body = `${o.y - r.year} years`; }
          await notify(r.category === 'birthday' ? 'birthday' : (r.category === 'other' ? 'reminder' : 'anniversary'), title, body, 'reminder', r.id);
          sent++;
        }
      }
    }
    // upcoming function reminders: 1 day before and on the day
    const fns = (await q(`SELECT id,title,fdate,venue FROM functions WHERE fdate IN (($1::date), ($1::date + 1))`, [`${today.y}-${pad(today.m)}-${pad(today.d)}`])).rows;
    for (const f of fns) {
      const isToday = String(f.fdate.toISOString ? f.fdate.toISOString() : f.fdate).slice(0, 10) === `${today.y}-${pad(today.m)}-${pad(today.d)}`;
      const off = isToday ? 0 : 1;
      const ins = await q('INSERT INTO reminder_log(reminder_id, occ_date, days_before) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING 1', ['fn:' + f.id, `${today.y}-${pad(today.m)}-${pad(today.d)}`, off]);
      if (ins.rows.length) { await notify('event', off === 0 ? `Today: ${f.title}` : `Tomorrow: ${f.title}`, f.venue || '', 'function', f.id); sent++; }
    }
    return sent;
  }

  // ----- helpers for API -----
  const contactVisible = (role, row) => role === 'admin' || !row.private;
  const socialLink = (v, host, label) => {
    if (!v) return '';
    v = String(v).trim();
    // profile.php?id= links: keep the id, everything else drops the query/fragment
    const profId = /profile\.php/i.test(v) && /[?&]id=(\d+)/.exec(v);
    if (profId) return 'https://www.' + host + '/profile.php?id=' + profId[1];
    v = v.split(/[?#]/)[0].replace(/\s+/g, '').replace(/\/+$/, '');
    if (!v) return '';
    if (!/^[@https:/.%\w-]+$/i.test(v)) throw new Error(label + ' is not valid');
    if (!/[\/:]/.test(v)) return 'https://www.' + host + '/' + v.replace(/^@/, '');
    let u;
    try { u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); } catch (e) { throw new Error(label + ' is not valid'); }
    if (u.protocol !== 'https:') throw new Error(label + ' must be a secure https address');
    return u.toString();
  };
  function cleanContact(b) {
    const out = {
      mobile: str(b.mobile, 20),
      mobile2: str(b.mobile2, 20),
      whatsapp: str(b.whatsapp, 20),
      email: str(b.email, 120),
      facebook: str(b.facebook, 300),
      instagram: str(b.instagram, 300),
      houseName: str(b.houseName, 140),
      street: str(b.street, 180),
      landmark: str(b.landmark, 140),
      city: str(b.city, 100),
      district: str(b.district, 100),
      state: str(b.state, 100),
      pincode: str(b.pincode, 20),
      country: str(b.country, 80),
      placeId: str(b.placeId, 140),
      lat: parseCoord(b.lat, -90, 90),
      lng: parseCoord(b.lng, -180, 180),
      address: str(b.address, 400),
      private: !!b.private,
    };
    const composed = composeAddress(out);
    if (composed) out.address = composed;

    const digits = (s) => s.replace(/[\s\-().]/g, '');
    const phone = (s, label) => {
      if (!s) return '';
      const d = digits(s);
      if (!/^\+[1-9]\d{6,14}$/.test(d)) throw new Error(`${label} needs a country code, like +919876543210`);
      return d;
    };
    out.mobile = phone(out.mobile, 'Mobile number');
    out.mobile2 = phone(out.mobile2, 'Second mobile number');
    out.whatsapp = phone(out.whatsapp, 'WhatsApp number');
    if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) throw new Error('Email address is not valid');
    if (out.facebook) {
      out.facebook = socialLink(out.facebook, 'facebook.com', 'Facebook link');
      try { const u = new URL(out.facebook); if (!/(^|\.)(facebook\.com|fb\.com|fb\.me)$/i.test(u.hostname)) throw new Error('x'); } catch (e) { throw new Error('Facebook link must be a facebook.com address or username'); }
    }
    if (out.instagram) {
      out.instagram = socialLink(out.instagram, 'instagram.com', 'Instagram link');
      try { const u = new URL(out.instagram); if (!/(^|\.)instagram\.com$/i.test(u.hostname)) throw new Error('x'); } catch (e) { throw new Error('Instagram link must be an instagram.com address or username'); }
    }
    return out;
  }
  const waLink = (c, text) => {
    const n = (c.whatsapp || c.mobile || '').replace(/\D/g, '');
    return n ? `https://wa.me/${n}${text ? '?text=' + encodeURIComponent(text) : ''}` : '';
  };
  const contactJson = (row) => {
    const obj = {
      mobile: row.mobile || '',
      mobile2: row.mobile2 || '',
      whatsapp: row.whatsapp || '',
      email: row.email || '',
      facebook: row.facebook || '',
      instagram: row.instagram || '',
      houseName: row.house_name != null ? row.house_name : (row.houseName || ''),
      street: row.street || '',
      landmark: row.landmark || '',
      city: row.city || '',
      district: row.district || '',
      state: row.state || '',
      pincode: row.pincode || '',
      country: row.country || '',
      placeId: row.place_id != null ? row.place_id : (row.placeId || ''),
      lat: typeof row.lat === 'number' && Number.isFinite(row.lat) ? row.lat : null,
      lng: typeof row.lng === 'number' && Number.isFinite(row.lng) ? row.lng : null,
      address: '',
      private: !!row.private,
      whatsappLink: waLink(row, ''),
      telLink: row.mobile ? 'tel:' + row.mobile : '',
      telLink2: row.mobile2 ? 'tel:' + row.mobile2 : '',
    };
    obj.address = row.address || composeAddress(obj);
    return obj;
  };

  // ===== API =====
  const api = express.Router();
  api.use(needAuth);
  api.use(express.json({ limit: '1mb' }));

  // members index (search + filters). Contact search respects privacy.
  api.get('/members', wrap(async (req, res) => {
    const term = str(req.query.q, 80).toLowerCase();
    const branch = str(req.query.branch, 120), gen = parseInt(req.query.generation, 10);
    const where = []; const params = [];
    if (term) {
      params.push('%' + term + '%');
      const p = params.length;
      const digits = term.replace(/\D/g, '');
      let cond = `lower(m.name || ' ' || m.nickname) LIKE $${p} OR lower(m.branch_label) LIKE $${p} OR (lower(coalesce(c.city,'') || ' ' || coalesce(c.district,'') || ' ' || coalesce(c.house_name,'') || ' ' || coalesce(c.address,'')) LIKE $${p} AND (c.private IS NOT TRUE OR ${req.role === 'admin' ? 'true' : 'false'}))`;
      if (digits.length >= 4) { params.push('%' + digits + '%'); cond += ` OR (regexp_replace(coalesce(c.mobile,'') || coalesce(c.mobile2,'') || coalesce(c.whatsapp,''), '\\D', '', 'g') LIKE $${params.length} AND (c.private IS NOT TRUE OR ${req.role === 'admin' ? 'true' : 'false'}))`; }
      where.push('(' + cond + ')');
    }
    if (branch) { params.push(branch); where.push(`m.branch_key = $${params.length}`); }
    if (gen) { params.push(gen); where.push(`m.generation = $${params.length}`); }
    const r = await q(`SELECT m.id,m.name,m.nickname,m.gender,m.branch_key,m.branch_label,m.generation,m.living,m.father,m.mother,m.spouse
      FROM members m LEFT JOIN member_contacts c ON c.member_id=m.id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY m.generation, lower(m.name) LIMIT 500`, params);
    res.json({ members: r.rows });
  }));
  api.get('/members/:id', wrap(async (req, res) => {
    const r = await q('SELECT id,name,nickname,gender,branch_key,branch_label,generation,living FROM members WHERE id=$1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'not found' });
    res.json({ member: r.rows[0] });
  }));
  api.get('/branches', wrap(async (req, res) => {
    const r = await q(`SELECT branch_key AS key, min(branch_label) AS label, count(*)::int AS members, min(generation)::int AS min_generation, max(generation)::int AS max_generation FROM members GROUP BY branch_key ORDER BY count(*) DESC, min(branch_label)`);
    const gens = await q('SELECT DISTINCT generation FROM members ORDER BY generation');
    res.json({ branches: r.rows, generations: gens.rows.map((x) => x.generation) });
  }));
  api.post('/resync', adminOnly, wrap(async (req, res) => {
    const r = await q(`SELECT value FROM kv WHERE key='ourFamilyMembers'`);
    if (!r.rows.length) return res.json({ ok: true, note: 'no members saved yet' });
    res.json({ ok: true, stats: await syncMembersFromJson(r.rows[0].value, req.role) });
  }));

  // contacts (with structured address & optional coordinates)
  api.get('/contacts/:id', wrap(async (req, res) => {
    const r = await q('SELECT * FROM member_contacts WHERE member_id=$1', [req.params.id]);
    const row = r.rows[0];
    if (!row) return res.json({ contact: null });
    if (!contactVisible(req.role, row)) return res.json({ contact: { hidden: true, private: true } });
    res.json({ contact: contactJson(row) });
  }));
  api.get('/contacts', wrap(async (req, res) => {
    const r = await q('SELECT * FROM member_contacts');
    const out = {};
    for (const row of r.rows) out[row.member_id] = contactVisible(req.role, row)
      ? contactJson(row)
      : { hidden: true, private: true };
    res.json({ contacts: out });
  }));
  api.put('/contacts/:id', wrap(async (req, res) => {
    const m = await q('SELECT 1 FROM members WHERE id=$1', [req.params.id]);
    if (!m.rows.length) return res.status(404).json({ error: 'member not found yet, save the member first' });
    const cur = (await q('SELECT private FROM member_contacts WHERE member_id=$1', [req.params.id])).rows[0];
    if (cur && cur.private && req.role !== 'admin') return res.status(403).json({ error: 'private contact details can be edited by the admin only' });
    let c;
    try { c = cleanContact(req.body || {}); } catch (e) { return res.status(400).json({ error: e.message }); }
    if (req.role !== 'admin') c.private = cur ? cur.private : false;
    await q(`INSERT INTO member_contacts(
        member_id,mobile,mobile2,whatsapp,email,facebook,instagram,address,
        house_name,street,landmark,city,district,state,pincode,country,place_id,lat,lng,
        private,updated_at
      ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,now())
      ON CONFLICT (member_id) DO UPDATE SET
        mobile=EXCLUDED.mobile,mobile2=EXCLUDED.mobile2,whatsapp=EXCLUDED.whatsapp,email=EXCLUDED.email,
        facebook=EXCLUDED.facebook,instagram=EXCLUDED.instagram,address=EXCLUDED.address,
        house_name=EXCLUDED.house_name,street=EXCLUDED.street,landmark=EXCLUDED.landmark,city=EXCLUDED.city,
        district=EXCLUDED.district,state=EXCLUDED.state,pincode=EXCLUDED.pincode,country=EXCLUDED.country,
        place_id=EXCLUDED.place_id,lat=EXCLUDED.lat,lng=EXCLUDED.lng,
        private=EXCLUDED.private,updated_at=now()`,
      [req.params.id, c.mobile, c.mobile2, c.whatsapp, c.email, c.facebook, c.instagram, c.address,
        c.houseName, c.street, c.landmark, c.city, c.district, c.state, c.pincode, c.country, c.placeId, c.lat, c.lng,
        c.private]);
    await audit(req, 'contact.save', 'member', req.params.id, { private: c.private });
    res.json({ ok: true, contact: contactJson({ ...c, house_name: c.houseName, place_id: c.placeId }) });
  }));

  // celebration & Islamic calendar preferences
  api.get('/celebration-prefs', wrap(async (req, res) => {
    let parsed = null;
    try { parsed = settings.celebration_prefs ? JSON.parse(settings.celebration_prefs) : null; } catch (e) { parsed = null; }
    res.json({ prefs: sanitizeCelebrationPrefs(parsed) });
  }));
  api.put('/celebration-prefs', adminOnly, wrap(async (req, res) => {
    const clean = sanitizeCelebrationPrefs(req.body || {});
    const json = JSON.stringify(clean);
    settings.celebration_prefs = json;
    await saveSetting('celebration_prefs', json);
    await audit(req, 'celebration.prefs', 'settings', 'celebration_prefs', { offset: clean.islamicOffsetDays, customCount: Object.keys(clean.customDates).length });
    res.json({ ok: true, prefs: clean });
  }));

  // google maps key config (from env or admin setting; never hardcoded)
  api.get('/maps-config', wrap(async (req, res) => {
    const envKey = String(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
    const settingKey = String(settings.google_maps_api_key || '').trim();
    res.json({ apiKey: envKey || settingKey, hasEnvKey: Boolean(envKey) });
  }));
  api.put('/maps-config', adminOnly, wrap(async (req, res) => {
    const apiKey = str(req.body && req.body.apiKey, 200);
    settings.google_maps_api_key = apiKey;
    await saveSetting('google_maps_api_key', apiKey);
    await audit(req, 'maps.config', 'settings', 'google_maps_api_key', { configured: Boolean(apiKey) });
    res.json({ ok: true, configured: Boolean(apiKey) });
  }));

  // reminders
  const REM_CATS = ['birthday', 'wedding', 'engagement', 'other'];
  const cleanDays = (v) => {
    const a = (Array.isArray(v) ? v : []).map(Number).filter((n) => [1, 3, 7, 30].includes(n));
    return [...new Set(a)].sort((x, y) => x - y);
  };
  api.get('/reminders', wrap(async (req, res) => {
    const today = todayIST();
    const r = await q(`SELECT r.*, m.name AS member_name FROM reminders r LEFT JOIN members m ON m.id=r.member_id WHERE NOT r.hidden`);
    const items = r.rows.map((x) => {
      const nx = nextOccurrence(x, today);
      return { id: x.id, memberId: x.member_id, memberName: x.member_name || '', category: x.category, title: x.title, month: x.month, day: x.day, year: x.year, repeatAnnual: x.repeat_annual, daysBefore: x.days_before, enabled: x.enabled, source: x.source, note: x.note, next: nx ? iso(nx) : null, daysUntil: nx ? nx.daysUntil : null };
    }).sort((a, b) => (a.daysUntil ?? 99999) - (b.daysUntil ?? 99999));
    res.json({ reminders: items, today: iso(today) });
  }));
  api.post('/reminders', wrap(async (req, res) => {
    const b = req.body || {};
    const category = REM_CATS.includes(b.category) ? b.category : 'other';
    const title = str(b.title, 140);
    const month = parseInt(b.month, 10), day = parseInt(b.day, 10);
    const year = b.year ? parseInt(b.year, 10) : null;
    if (!title) return res.status(400).json({ error: 'Title is required' });
    if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= new Date(Date.UTC(2024, month, 0)).getUTCDate())) return res.status(400).json({ error: 'Date is not valid' });
    if (year && (year < 1000 || year > 2200)) return res.status(400).json({ error: 'Year is not valid' });
    let memberId = null;
    if (b.memberId) {
      const m = await q('SELECT 1 FROM members WHERE id=$1', [String(b.memberId)]);
      if (!m.rows.length) return res.status(400).json({ error: 'Member not found' });
      memberId = String(b.memberId);
    }
    const days = cleanDays(b.daysBefore);
    try {
      const id = uid();
      await q(`INSERT INTO reminders(id,member_id,category,title,month,day,year,repeat_annual,days_before,enabled,source,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,true,'manual',$10)`,
        [id, memberId, category, title, month, day, year, b.repeatAnnual !== false, days.length ? days : [1], str(b.note, 300)]);
      await audit(req, 'reminder.create', 'reminder', id, { title });
      res.json({ ok: true, id });
    } catch (e) {
      if (e.code === '23505') return res.status(409).json({ error: 'This reminder already exists' });
      throw e;
    }
  }));
  api.put('/reminders/:id', wrap(async (req, res) => {
    const cur = (await q('SELECT * FROM reminders WHERE id=$1', [req.params.id])).rows[0];
    if (!cur) return res.status(404).json({ error: 'not found' });
    const b = req.body || {};
    const sets = []; const params = [req.params.id];
    const set = (col, val) => { params.push(val); sets.push(`${col}=$${params.length}`); };
    if (b.enabled !== undefined) set('enabled', !!b.enabled);
    if (b.daysBefore !== undefined) { const d = cleanDays(b.daysBefore); set('days_before', d.length ? d : [1]); }
    if (b.repeatAnnual !== undefined) set('repeat_annual', !!b.repeatAnnual);
    if (b.note !== undefined) set('note', str(b.note, 300));
    if (cur.source === 'manual') {
      if (b.title !== undefined) { const t = str(b.title, 140); if (!t) return res.status(400).json({ error: 'Title is required' }); set('title', t); }
      if (b.month !== undefined || b.day !== undefined) {
        const month = parseInt(b.month ?? cur.month, 10), day = parseInt(b.day ?? cur.day, 10);
        if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= new Date(Date.UTC(2024, month, 0)).getUTCDate())) return res.status(400).json({ error: 'Date is not valid' });
        set('month', month); set('day', day);
      }
      if (b.category !== undefined && REM_CATS.includes(b.category)) set('category', b.category);
    } else if (b.title !== undefined || b.month !== undefined || b.day !== undefined) {
      return res.status(400).json({ error: 'This reminder follows the member profile. Change the date on the member instead.' });
    }
    if (!sets.length) return res.json({ ok: true });
    try { await q(`UPDATE reminders SET ${sets.join(',')}, updated_at=now() WHERE id=$1`, params); }
    catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'This reminder already exists' }); throw e; }
    await audit(req, 'reminder.update', 'reminder', req.params.id, {});
    res.json({ ok: true });
  }));
  api.delete('/reminders/:id', adminOnly, wrap(async (req, res) => {
    const cur = (await q('SELECT source FROM reminders WHERE id=$1', [req.params.id])).rows[0];
    if (!cur) return res.status(404).json({ error: 'not found' });
    // an auto reminder would be re-created by the next sync; keep the row but hide it and switch it off for good
    if (cur.source === 'auto') { await q('UPDATE reminders SET enabled=false, hidden=true, updated_at=now() WHERE id=$1', [req.params.id]); await audit(req, 'reminder.delete', 'reminder', req.params.id, { hidden: true }); return res.json({ ok: true, hidden: true }); }
    await q('DELETE FROM reminders WHERE id=$1', [req.params.id]);
    await audit(req, 'reminder.delete', 'reminder', req.params.id, {});
    res.json({ ok: true });
  }));
  api.get('/calendar', wrap(async (req, res) => {
    const today = todayIST();
    const year = parseInt(req.query.year, 10) || today.y, month = parseInt(req.query.month, 10) || today.m;
    if (month < 1 || month > 12) return res.status(400).json({ error: 'bad month' });
    const rems = (await q('SELECT r.*, m.name AS member_name FROM reminders r LEFT JOIN members m ON m.id=r.member_id WHERE r.enabled AND r.month=$1', [month])).rows;
    const items = [];
    for (const r of rems) {
      if (!r.repeat_annual && r.year && r.year !== year) continue;
      const o = occurrence(r, year);
      items.push({ date: iso(o), type: r.category, title: r.title, id: r.id });
    }
    const first = `${year}-${pad(month)}-01`;
    const fns = (await q(`SELECT id,title,fdate,venue FROM functions WHERE fdate >= $1::date AND fdate < ($1::date + interval '1 month')`, [first])).rows;
    for (const f of fns) items.push({ date: new Date(f.fdate).toISOString().slice(0, 10), type: 'function', title: f.title, id: f.id });
    items.sort((a, b) => a.date.localeCompare(b.date));
    res.json({ year, month, items });
  }));

  // functions + invitations
  const fnRow = (f) => ({ id: f.id, title: f.title, category: f.category, date: new Date(f.fdate).toISOString().slice(0, 10), time: f.ftime, venue: f.venue, description: f.description, branchKeys: f.branch_keys, createdBy: f.created_by });
  function cleanFunction(b) {
    const title = str(b.title, 140);
    if (!title) throw new Error('Title is required');
    const date = str(b.date, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date + 'T00:00:00Z').getTime()) || new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date) throw new Error('Date is not valid');
    const time = str(b.time, 5);
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Time is not valid');
    return { title, category: str(b.category, 40) || 'Function', date, time, venue: str(b.venue, 200), description: str(b.description, 1500), branchKeys: (Array.isArray(b.branchKeys) ? b.branchKeys : []).map((x) => str(x, 120)).filter(Boolean).slice(0, 100) };
  }
  api.get('/functions', wrap(async (req, res) => {
    const term = str(req.query.q, 80).toLowerCase(), branch = str(req.query.branch, 120), from = str(req.query.from, 10), to = str(req.query.to, 10), when = str(req.query.when, 10);
    const where = []; const params = [];
    if (term) { params.push('%' + term + '%'); where.push(`(lower(f.title) LIKE $${params.length} OR lower(f.venue) LIKE $${params.length} OR lower(f.category) LIKE $${params.length})`); }
    if (branch) { params.push(branch); where.push(`($${params.length} = ANY(f.branch_keys) OR EXISTS (SELECT 1 FROM invitations i JOIN members m ON m.id=i.member_id WHERE i.function_id=f.id AND m.branch_key=$${params.length}))`); }
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) { params.push(from); where.push(`f.fdate >= $${params.length}::date`); }
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) { params.push(to); where.push(`f.fdate <= $${params.length}::date`); }
    const t = todayIST(); const todayStr = `${t.y}-${pad(t.m)}-${pad(t.d)}`;
    if (when === 'upcoming') { params.push(todayStr); where.push(`f.fdate >= $${params.length}::date`); }
    if (when === 'past') { params.push(todayStr); where.push(`f.fdate < $${params.length}::date`); }
    const r = await q(`SELECT f.*,
      (SELECT count(*)::int FROM invitations i WHERE i.function_id=f.id) AS invited,
      (SELECT count(*)::int FROM invitations i WHERE i.function_id=f.id AND i.status='accepted') AS accepted,
      (SELECT count(*)::int FROM invitations i WHERE i.function_id=f.id AND i.status='declined') AS declined,
      (SELECT count(*)::int FROM invitations i WHERE i.function_id=f.id AND i.status='pending') AS pending
      FROM functions f ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY f.fdate ${when === 'past' ? 'DESC' : 'ASC'}, f.title LIMIT 300`, params);
    res.json({ functions: r.rows.map((f) => ({ ...fnRow(f), invited: f.invited, accepted: f.accepted, declined: f.declined, pending: f.pending })) });
  }));
  api.post('/functions', adminOnly, wrap(async (req, res) => {
    let c; try { c = cleanFunction(req.body || {}); } catch (e) { return res.status(400).json({ error: e.message }); }
    const dup = await q('SELECT id FROM functions WHERE lower(title)=lower($1) AND fdate=$2::date', [c.title, c.date]);
    if (dup.rows.length) return res.status(409).json({ error: 'A function with this title and date already exists' });
    const id = uid();
    await q('INSERT INTO functions(id,title,category,fdate,ftime,venue,description,branch_keys,created_by) VALUES($1,$2,$3,$4::date,$5,$6,$7,$8,$9)', [id, c.title, c.category, c.date, c.time, c.venue, c.description, c.branchKeys, req.role]);
    await audit(req, 'function.create', 'function', id, { title: c.title });
    res.json({ ok: true, id });
  }));
  api.put('/functions/:id', adminOnly, wrap(async (req, res) => {
    let c; try { c = cleanFunction(req.body || {}); } catch (e) { return res.status(400).json({ error: e.message }); }
    const r = await q('UPDATE functions SET title=$2,category=$3,fdate=$4::date,ftime=$5,venue=$6,description=$7,branch_keys=$8,updated_at=now() WHERE id=$1 RETURNING id', [req.params.id, c.title, c.category, c.date, c.time, c.venue, c.description, c.branchKeys]);
    if (!r.rows.length) return res.status(404).json({ error: 'not found' });
    await audit(req, 'function.update', 'function', req.params.id, { title: c.title });
    res.json({ ok: true });
  }));
  api.delete('/functions/:id', adminOnly, wrap(async (req, res) => {
    const r = await q('DELETE FROM functions WHERE id=$1 RETURNING title', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'not found' });
    await audit(req, 'function.delete', 'function', req.params.id, { title: r.rows[0].title });
    res.json({ ok: true });
  }));
  api.get('/functions/:id/invitations', wrap(async (req, res) => {
    const f = (await q('SELECT * FROM functions WHERE id=$1', [req.params.id])).rows[0];
    if (!f) return res.status(404).json({ error: 'not found' });
    const rows = (await q(`SELECT i.id,i.status,i.token,i.link_shared_at,i.responded_at,m.id AS member_id,m.name,m.branch_label,m.generation,
      c.mobile,c.whatsapp,c.private FROM invitations i JOIN members m ON m.id=i.member_id LEFT JOIN member_contacts c ON c.member_id=m.id
      WHERE i.function_id=$1 ORDER BY m.branch_label, m.generation, lower(m.name)`, [req.params.id])).rows;
    const origin = `${req.protocol}://${req.get('host')}`;
    const fd = fnRow(f);
    res.json({ function: fd, invitations: rows.map((r) => {
      const visible = req.role === 'admin' || !r.private;
      const msg = `You are invited to ${fd.title} on ${fd.date}${fd.time ? ' at ' + fd.time : ''}${fd.venue ? ', ' + fd.venue : ''}. Please reply here: ${origin}/rsvp.html?t=${r.token}`;
      return { id: r.id, memberId: r.member_id, name: r.name, branch: r.branch_label, generation: r.generation, status: r.status, linkSharedAt: r.link_shared_at, respondedAt: r.responded_at,
        rsvpUrl: req.role === 'admin' ? `${origin}/rsvp.html?t=${r.token}` : undefined,
        whatsappLink: req.role === 'admin' && visible ? waLink({ whatsapp: r.whatsapp, mobile: r.mobile }, msg) : '' };
    }) });
  }));
  // Recipient selection. mode: all | branches | generations | members. Always previewable.
  async function resolveRecipients(b) {
    const mode = ['all', 'branches', 'generations', 'members'].includes(b.mode) ? b.mode : 'all';
    const exclude = new Set((Array.isArray(b.excludeIds) ? b.excludeIds : []).map(String));
    const where = ['m.living']; const params = [];
    if (mode === 'branches') { params.push((Array.isArray(b.branchKeys) ? b.branchKeys : []).map(String)); where.push(`m.branch_key = ANY($${params.length}::text[])`); }
    if (mode === 'generations') { params.push((Array.isArray(b.generations) ? b.generations : []).map(Number).filter(Number.isInteger)); where.push(`m.generation = ANY($${params.length}::int[])`); }
    if (mode === 'members') { params.push((Array.isArray(b.memberIds) ? b.memberIds : []).map(String)); where.push(`m.id = ANY($${params.length}::text[])`); }
    if (mode === 'branches' && Array.isArray(b.generations) && b.generations.length) { params.push(b.generations.map(Number).filter(Number.isInteger)); where.push(`m.generation = ANY($${params.length}::int[])`); }
    const rows = (await q(`SELECT m.id,m.name,m.branch_label,m.generation FROM members m WHERE ${where.join(' AND ')} ORDER BY m.branch_label, m.generation, lower(m.name)`, params)).rows;
    return rows.filter((r) => !exclude.has(r.id));
  }
  api.post('/functions/:id/invite', adminOnly, wrap(async (req, res) => {
    const f = (await q('SELECT id,title FROM functions WHERE id=$1', [req.params.id])).rows[0];
    if (!f) return res.status(404).json({ error: 'not found' });
    const recipients = await resolveRecipients(req.body || {});
    const existing = new Set((await q('SELECT member_id FROM invitations WHERE function_id=$1', [req.params.id])).rows.map((r) => r.member_id));
    const view = recipients.map((r) => ({ ...r, alreadyInvited: existing.has(r.id) }));
    if (req.body && req.body.preview) return res.json({ preview: true, total: view.length, newInvites: view.filter((x) => !x.alreadyInvited).length, skipped: view.filter((x) => x.alreadyInvited).length, recipients: view });
    if (!recipients.length) return res.status(400).json({ error: 'No eligible members selected' });
    let created = 0;
    for (const r of view) {
      if (r.alreadyInvited) continue;
      const ins = await q(`INSERT INTO invitations(id,function_id,member_id,token) VALUES($1,$2,$3,$4) ON CONFLICT (function_id, member_id) DO NOTHING RETURNING 1`, [uid(), req.params.id, r.id, crypto.randomBytes(16).toString('base64url')]);
      if (ins.rows.length) created++;
    }
    if (created) await notify('invitation', `Invitation: ${f.title}`, `${created} ${created === 1 ? 'member' : 'members'} invited`, 'function', req.params.id);
    await audit(req, 'invite.send', 'function', req.params.id, { created, skipped: view.length - created });
    res.json({ ok: true, created, skipped: view.length - created });
  }));
  api.post('/invitations/:id/shared', adminOnly, wrap(async (req, res) => {
    await q('UPDATE invitations SET link_shared_at=now() WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  }));
  api.put('/invitations/:id', wrap(async (req, res) => {
    const status = req.body && req.body.status;
    if (!['pending', 'accepted', 'declined'].includes(status)) return res.status(400).json({ error: 'bad status' });
    const r = await q('UPDATE invitations SET status=$2, responded_at=CASE WHEN $2=\'pending\' THEN NULL ELSE now() END WHERE id=$1 RETURNING function_id', [req.params.id, status]);
    if (!r.rows.length) return res.status(404).json({ error: 'not found' });
    await audit(req, 'invite.status', 'invitation', req.params.id, { status });
    res.json({ ok: true });
  }));
  api.delete('/invitations/:id', adminOnly, wrap(async (req, res) => {
    await q('DELETE FROM invitations WHERE id=$1', [req.params.id]);
    await audit(req, 'invite.remove', 'invitation', req.params.id, {});
    res.json({ ok: true });
  }));

  // notifications
  api.get('/notifications', wrap(async (req, res) => {
    const r = await q(`SELECT n.*, (nr.notification_id IS NOT NULL) AS read FROM notifications n LEFT JOIN notification_reads nr ON nr.notification_id=n.id AND nr.role=$1 ORDER BY n.created_at DESC LIMIT 100`, [req.role]);
    res.json({ notifications: r.rows.map((n) => ({ id: Number(n.id), kind: n.kind, title: n.title, body: n.body, refType: n.ref_type, refId: n.ref_id, createdAt: n.created_at, read: n.read })), unread: r.rows.filter((n) => !n.read).length });
  }));
  api.post('/notifications/read', wrap(async (req, res) => {
    await q(`INSERT INTO notification_reads(role, notification_id) SELECT $1, id FROM notifications ON CONFLICT DO NOTHING`, [req.role]);
    res.json({ ok: true });
  }));
  api.post('/announcements', adminOnly, wrap(async (req, res) => {
    const title = str(req.body && req.body.title, 120), body = str(req.body && req.body.body, 600);
    if (!title) return res.status(400).json({ error: 'Title is required' });
    const id = await notify('announcement', title, body, '', '');
    await audit(req, 'announcement', 'notification', String(id), { title });
    res.json({ ok: true });
  }));
  api.get('/push/key', wrap(async (req, res) => res.json({ publicKey: webpush ? settings.vapid_pub : null })));
  api.post('/push/subscribe', wrap(async (req, res) => {
    const s = req.body || {};
    if (!webpush) return res.status(503).json({ error: 'push not available' });
    if (!s.endpoint || !/^https:\/\//.test(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) return res.status(400).json({ error: 'bad subscription' });
    await q(`INSERT INTO push_subscriptions(endpoint,role,p256dh,auth) VALUES($1,$2,$3,$4) ON CONFLICT (endpoint) DO UPDATE SET role=EXCLUDED.role,p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth`, [String(s.endpoint).slice(0, 600), req.role, String(s.keys.p256dh).slice(0, 200), String(s.keys.auth).slice(0, 100)]);
    res.json({ ok: true });
  }));
  api.post('/push/unsubscribe', wrap(async (req, res) => {
    await q('DELETE FROM push_subscriptions WHERE endpoint=$1', [String((req.body && req.body.endpoint) || '')]);
    res.json({ ok: true });
  }));

  // dashboard (database parts; stories and albums come from the blobs on the client)
  api.get('/dashboard', wrap(async (req, res) => {
    const today = todayIST();
    const tot = (await q(`SELECT count(*)::int AS members, count(DISTINCT branch_key)::int AS branches, coalesce(max(generation),0)::int AS generations FROM members`)).rows[0];
    const rems = (await q(`SELECT r.*, m.name AS member_name FROM reminders r LEFT JOIN members m ON m.id=r.member_id WHERE r.enabled`)).rows;
    const upcoming = rems.map((r) => ({ r, nx: nextOccurrence(r, today) })).filter((x) => x.nx).map((x) => ({ id: x.r.id, memberId: x.r.member_id, category: x.r.category, title: x.r.title, year: x.r.year || null, next: iso(x.nx), daysUntil: x.nx.daysUntil }));
    const todayList = upcoming.filter((x) => x.daysUntil === 0);
    const soon = upcoming.filter((x) => x.daysUntil > 0 && x.daysUntil <= 30).sort((a, b) => a.daysUntil - b.daysUntil);
    const t = `${today.y}-${pad(today.m)}-${pad(today.d)}`;
    const fns = (await q(`SELECT f.*, (SELECT count(*)::int FROM invitations i WHERE i.function_id=f.id AND i.status='pending') AS pending FROM functions f WHERE f.fdate >= $1::date ORDER BY f.fdate LIMIT 5`, [t])).rows;
    const pend = (await q(`SELECT count(*)::int AS n FROM invitations i JOIN functions f ON f.id=i.function_id WHERE i.status='pending' AND f.fdate >= $1::date`, [t])).rows[0].n;
    const unread = (await q(`SELECT count(*)::int AS n FROM notifications n WHERE NOT EXISTS (SELECT 1 FROM notification_reads nr WHERE nr.notification_id=n.id AND nr.role=$1)`, [req.role])).rows[0].n;
    res.json({ today: t, totals: tot,
      todayCelebrations: todayList, upcomingBirthdays: soon.filter((x) => x.category === 'birthday').slice(0, 8), upcomingAnniversaries: soon.filter((x) => x.category === 'wedding' || x.category === 'engagement').slice(0, 8), upcomingOther: soon.filter((x) => x.category === 'other').slice(0, 5),
      upcomingFunctions: fns.map((f) => ({ ...fnRow(f), pending: f.pending })), pendingInvitations: pend, unreadNotifications: unread });
  }));

  api.get('/activity', adminOnly, wrap(async (req, res) => {
    const r = await q(`SELECT id, ts, who, role, text, label FROM activity_log WHERE ts > now() - interval '24 hours' ORDER BY ts DESC LIMIT 500`);
    res.json({ entries: r.rows });
  }));
  api.get('/audit', adminOnly, wrap(async (req, res) => {
    const r = await q(`SELECT id, ts, role, action, entity, entity_id, detail FROM audit_log WHERE ts > now() - interval '24 hours' ORDER BY ts DESC LIMIT 500`);
    res.json({ entries: r.rows });
  }));
  api.delete('/activity/:id', adminOnly, wrap(async (req, res) => { await q('DELETE FROM activity_log WHERE id=$1', [Number(req.params.id) || 0]); res.json({ ok: true }); }));
  api.delete('/activity', adminOnly, wrap(async (req, res) => { await q('DELETE FROM activity_log'); res.json({ ok: true }); }));
  api.delete('/audit/:id', adminOnly, wrap(async (req, res) => { await q('DELETE FROM audit_log WHERE id=$1', [Number(req.params.id) || 0]); res.json({ ok: true }); }));
  api.delete('/audit', adminOnly, wrap(async (req, res) => { await q('DELETE FROM audit_log'); res.json({ ok: true }); }));
  api.get('/export', adminOnly, wrap(async (req, res) => {
    const out = {};
    for (const t of ['members', 'member_contacts', 'reminders', 'functions', 'invitations', 'notifications', 'audit_log']) out[t] = (await q(`SELECT * FROM ${t}`)).rows;
    res.set('Content-Disposition', 'attachment; filename="family-platform-export.json"');
    res.json({ exportedAt: new Date().toISOString(), tables: out });
  }));
  app.use('/api/smart', api);

  // ===== public RSVP (no login): token only, shows nothing but the function and the invited name =====
  const pub = express.Router();
  pub.use(express.json({ limit: '10kb' }));
  const rsvpTries = new Map();
  pub.use((req, res, next) => {
    const now = Date.now(); const a = (rsvpTries.get(req.ip) || []).filter((t) => now - t < 10 * 60 * 1000);
    if (a.length >= 60) return res.status(429).json({ error: 'Too many tries' });
    a.push(now); rsvpTries.set(req.ip, a); next();
  });
  const validTok = (t) => /^[A-Za-z0-9_-]{16,40}$/.test(String(t || ''));
  pub.get('/rsvp/:token', wrap(async (req, res) => {
    if (!validTok(req.params.token)) return res.status(404).json({ error: 'not found' });
    const r = (await q(`SELECT i.status, m.name, f.title, f.fdate, f.ftime, f.venue, f.description FROM invitations i JOIN members m ON m.id=i.member_id JOIN functions f ON f.id=i.function_id WHERE i.token=$1`, [req.params.token])).rows[0];
    if (!r) return res.status(404).json({ error: 'not found' });
    res.json({ name: r.name, title: r.title, date: new Date(r.fdate).toISOString().slice(0, 10), time: r.ftime, venue: r.venue, description: r.description, status: r.status });
  }));
  pub.post('/rsvp/:token', wrap(async (req, res) => {
    if (!validTok(req.params.token)) return res.status(404).json({ error: 'not found' });
    const status = req.body && req.body.status;
    if (!['accepted', 'declined'].includes(status)) return res.status(400).json({ error: 'bad status' });
    const r = await q(`UPDATE invitations SET status=$2, responded_at=now() WHERE token=$1 RETURNING id`, [req.params.token, status]);
    if (!r.rows.length) return res.status(404).json({ error: 'not found' });
    await audit('guest', 'rsvp', 'invitation', r.rows[0].id, { status });
    res.json({ ok: true, status });
  }));
  app.use('/api/public', pub);

  async function start() {
    await ensureSchema();
    // Clear the notifications that existed when the seven-day retention feature was introduced.
    // The persistent marker makes this a one-time cleanup, not a deletion on every restart.
    await q(`CREATE TABLE IF NOT EXISTS notification_cleanup_flags(flag text PRIMARY KEY, completed_at timestamptz NOT NULL DEFAULT now())`);
    await q(`WITH first_run AS (
      INSERT INTO notification_cleanup_flags(flag) VALUES('clear_existing_alerts_once_2026_12')
      ON CONFLICT DO NOTHING RETURNING 1
    )
    DELETE FROM notifications WHERE EXISTS (SELECT 1 FROM first_run)`);
    await initPush();
    const m = await q(`SELECT value FROM kv WHERE key='ourFamilyMembers'`);
    if (m.rows.length) console.log('smart: initial member sync', JSON.stringify(await syncMembersFromJson(m.rows[0].value, 'system')));
    const tick = () => runReminders().then((n) => n && console.log('smart: reminders sent', n)).catch((e) => console.error('reminder tick', e.message));
    setTimeout(tick, 20000);
    setInterval(tick, 15 * 60 * 1000);
  }
  return { start, afterKvSave, runReminders, syncMembersFromJson, _t: { parseDMY, nextOccurrence, occurrence, buildGraph, cleanContact, composeAddress, sanitizeCelebrationPrefs } };
};
