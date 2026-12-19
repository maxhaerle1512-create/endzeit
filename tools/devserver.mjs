// Lokaler Entwicklungsserver: liefert web/ aus und bildet Login + Datenbank-Aufrufe nach.
// Die Spielregeln laufen dabei in derselben Postgres-Datenbank wie online (gleiche Migrationen).
// Start: node tools/devserver.mjs   (vorher tools/reset_local_db.sh)
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { scryptSync, randomBytes, randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const PORT = +process.env.PORT || 8787;
const SECRET = process.env.DEV_SECRET || 'endzeit-dev-secret';
const USERS = process.env.DEV_USERS || path.join(ROOT, 'tools', '.dev-users.json');
// Seit 19.12.2026 eine offene Verbindung zur Datenbank statt psql pro Anfrage: Unter Last (Klick-Tests)
// dauerte das Starten von psql 1–8 Sekunden pro Aufruf, jetzt sind es Millisekunden.
const db = new pg.Pool({ host: process.env.PGHOST || '/tmp', port: +(process.env.PGPORT || 54329), user: 'postgres', database: process.env.PGDB || 'endzeit', max: 8 });
db.on('error', e => console.error('Datenbank:', e.message));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp' };
let users = {};
try { users = JSON.parse(await readFile(USERS, 'utf8')); } catch (e) {}
const saveUsers = () => writeFile(USERS, JSON.stringify(users));
const sign = id => id + '.' + createHmac('sha256', SECRET).update(id).digest('hex').slice(0, 32);
const verify = t => { const id = String(t || '').split('.')[0]; if (!/^[0-9a-f-]{36}$/.test(id)) return null; const a = Buffer.from(sign(id)), b = Buffer.from(String(t)); return a.length === b.length && timingSafeEqual(a, b) ? id : null; };
// Spielaufruf wie bei Supabase: als angemeldeter Spieler (Rolle authenticated, eigene ID im JWT-Feld)
async function rpc(uid, fn, a) {
  const c = await db.connect();
  try {
    await c.query('begin');
    await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    const r = await c.query(`select public.${fn}($1::jsonb) as j`, [JSON.stringify(a)]);
    await c.query('commit');
    return r.rows[0].j;
  } catch (e) { await c.query('rollback').catch(() => {}); throw e; }
  finally { c.release(); }
}
async function body(req) { let b = ''; for await (const c of req) { b += c; if (b.length > 1e5) throw new Error('zu groß'); } try { return JSON.parse(b || '{}'); } catch (e) { return {}; } }
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname === '/dev/signup') {
      const { email, password } = await body(req); const e = String(email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return send(res, 400, { error: 'Bitte eine gültige E-Mail eingeben.' });
      if (String(password || '').length < 8) return send(res, 400, { error: 'Password should be at least 8 characters' });
      if (users[e]) return send(res, 400, { error: 'User already registered' });
      const id = randomUUID(), salt = randomBytes(16).toString('hex');
      await db.query('insert into auth.users(id,email) values ($1::uuid, $2)', [id, e]);
      users[e] = { id, salt, hash: scryptSync(password, salt, 32).toString('hex') }; await saveUsers();
      return send(res, 200, { id, token: sign(id) });
    }
    if (req.method === 'POST' && url.pathname === '/dev/login') {
      const { email, password } = await body(req); const u = users[String(email || '').trim().toLowerCase()];
      if (!u || scryptSync(String(password || ''), u.salt, 32).toString('hex') !== u.hash) return send(res, 400, { error: 'Invalid login credentials' });
      return send(res, 200, { id: u.id, token: sign(u.id) });
    }
    const m = /^\/dev\/rpc\/(api_[a-z_]+)$/.exec(url.pathname);
    if (req.method === 'POST' && m) {
      const uid = verify((req.headers.authorization || '').replace(/^Bearer /, ''));
      if (!uid) return send(res, 401, { error: 'JWT expired' });
      const a = await body(req);
      const t0 = Date.now();
      try { return send(res, 200, await rpc(uid, m[1], a)); } catch (e) { return send(res, 400, { error: e.message }); }
      finally { if (process.env.DEV_LOG) console.error(`${m[1]} ${Date.now() - t0} ms`); }
    }
    if (url.pathname === '/config.js') { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end("window.ENDZEIT={driver:'dev',env:'lokal'};"); }
    let f = path.normalize(path.join(WEB, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!f.startsWith(WEB)) { res.writeHead(403); return res.end(); }
    const data = await readFile(f).catch(() => null);
    if (!data) { res.writeHead(404); return res.end('nicht gefunden'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(data);
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}).listen(PORT, () => console.log(`Endzeit lokal: http://localhost:${PORT}`));
