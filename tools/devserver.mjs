// Lokaler Entwicklungsserver: liefert web/ aus und bildet Login + Datenbank-Aufrufe nach.
// Die Spielregeln laufen dabei in derselben Postgres-Datenbank wie online (gleiche Migrationen).
// Start: node tools/devserver.mjs   (vorher tools/reset_local_db.sh)
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { scryptSync, randomBytes, randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const PORT = +process.env.PORT || 8787;
const SECRET = process.env.DEV_SECRET || 'endzeit-dev-secret';
const USERS = path.join(ROOT, 'tools', '.dev-users.json');
const PG = ['-h', process.env.PGHOST || '/tmp', '-p', process.env.PGPORT || '54329', '-U', 'postgres', '-d', process.env.PGDB || 'endzeit', '-At', '-q', '-v', 'ON_ERROR_STOP=1'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
let users = {};
try { users = JSON.parse(await readFile(USERS, 'utf8')); } catch (e) {}
const saveUsers = () => writeFile(USERS, JSON.stringify(users));
const sign = id => id + '.' + createHmac('sha256', SECRET).update(id).digest('hex').slice(0, 32);
const verify = t => { const id = String(t || '').split('.')[0]; if (!/^[0-9a-f-]{36}$/.test(id)) return null; const a = Buffer.from(sign(id)), b = Buffer.from(String(t)); return a.length === b.length && timingSafeEqual(a, b) ? id : null; };
function psql(sql) {
  return new Promise((ok, no) => {
    const p = spawn('psql', PG); let out = '', err = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('close', c => c ? no(new Error((err.match(/ERROR:\s+(.*)/) || [, err.trim() || 'Datenbankfehler'])[1])) : ok(out.trim()));
    p.stdin.end(sql);
  });
}
const lit = s => { const tag = 'q' + randomBytes(6).toString('hex'); return `$${tag}$${s}$${tag}$`; };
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
      await psql(`insert into auth.users(id,email) values (${lit(id)}::uuid, ${lit(e)});`);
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
      const sql = `begin; set local role authenticated;\n\\o /dev/null\nselect set_config('request.jwt.claim.sub', ${lit(uid)}, true);\n\\o\nselect public.${m[1]}(${lit(JSON.stringify(a))}::jsonb); commit;\n`;
      try { return send(res, 200, JSON.parse(await psql(sql))); } catch (e) { return send(res, 400, { error: e.message }); }
    }
    if (url.pathname === '/config.js') { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end("window.ENDZEIT={driver:'dev',env:'lokal'};"); }
    let f = path.normalize(path.join(WEB, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!f.startsWith(WEB)) { res.writeHead(403); return res.end(); }
    const data = await readFile(f).catch(() => null);
    if (!data) { res.writeHead(404); return res.end('nicht gefunden'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(data);
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}).listen(PORT, () => console.log(`Endzeit lokal: http://localhost:${PORT}`));
