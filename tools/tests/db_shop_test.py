"""Tests für Version 1.2 „Ein Bunker“ (Teil 8, Migration 25): ein Shop, Luxusartikel als Belohnung des Ordens
Vorher tools/reset_local_db.sh ausführen."""
import subprocess, json, uuid, os, sys, re, pathlib
PG = ['psql', '-h', os.environ.get('PGHOST', '/tmp'), '-p', os.environ.get('PGPORT', '54329'), '-U', 'postgres', '-d', os.environ.get('PGDB', 'endzeit'), '-At', '-q', '-v', 'ON_ERROR_STOP=1']
ROOT = pathlib.Path(__file__).resolve().parents[2]
def sql(q):
    r = subprocess.run(PG, input=q, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip().split('\n')[0])
    return r.stdout.strip()
def call(uid, fn, a=None):
    tag = 'J' + uuid.uuid4().hex[:8]
    q = f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\nselect public.{fn}(${tag}${json.dumps(a or {})}${tag}$::jsonb); commit;\n"
    out = json.loads(sql(q))
    return out
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@t')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
def j(q): return json.loads(sql(q))
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a):
    try: fn(*a); return ''
    except RuntimeError as e: return str(e)

HEAL = True
def raw(uid, q):
    return sql(f"begin; set local role authenticated;\n\\o {os.devnull}\nselect set_config('request.jwt.claim.sub','{uid}',true);\n\\o\n{q}; commit;\n")
def relikte(u, n): call(u, 'api_sp_me'); sql(f"update s_profile set licht = {n} where user_id = '{u}'")
def lv(tab, u, k): return int(sql(f"select coalesce((lvl->>'{k}')::int, 0) from {tab} where user_id = '{u}'") or 0)

A, B, C = user('Ada'), user('Ben'), user('Cem')
# ---------- 1. Kaufsperre ----------
relikte(A, 500000); call(A, 'api_c_me')
check('Elite' in err(call, A, 'api_sp_shop', {'act': 'buy', 'id': 'kosmos'}), 'Kosmisches Bewusstsein ist nicht mehr kaufbar')
check('Elite' in err(call, A, 'api_c_shop', {'act': 'buy', 'id': 'allsehend'}), 'Das Allsehende Auge ist nicht mehr kaufbar')
check(lv('s_profile', A, 'kosmos') == 0 and lv('c_profile', A, 'allsehend') == 0 and int(sql(f"select licht from s_profile where user_id='{A}'")) == 500000, 'nichts abgebucht, nichts vergeben')
r = call(A, 'api_sp_shop', {'act': 'buy', 'id': 'ring'})
check(r['lvl']['ring'] == 1 and r['licht'] == 500000 - 25, 'andere Artikel lassen sich weiter kaufen')
r = call(A, 'api_c_shop', {'act': 'buy', 'id': 'monitor'})
check(r['lvl']['monitor'] == 1, 'auch im Archiv')
check(err(raw, A, "select public.sp_shop_base('{\"act\":\"buy\",\"id\":\"kosmos\"}')") != '' and err(raw, A, "select public.c_shop_base('{\"act\":\"buy\",\"id\":\"allsehend\"}')") != '', 'Sperre lässt sich nicht umgehen')
check(err(raw, A, "select public.orden_lux(auth.uid())") != '', 'Geschenk nicht selbst auslösbar')

# ---------- 2. Elite bekommt beide ----------
me = call(B, 'api_o_me')
check(not me['elite'] and 'luxNew' not in me and lv('s_profile', B, 'kosmos') == 0, 'ohne Elite kein Geschenk')
sql(f"update o_profile set credit = '{{\"endzeit\":3,\"erwachen\":3,\"auge\":3}}', nacht_at = now() where user_id = '{B}'")
me = call(B, 'api_o_me')
check(me['elite'] and me['luxNew'] is True, 'Elite: Belohnung wird beim Öffnen des Ordens vergeben')
check(lv('s_profile', B, 'kosmos') == 1 and lv('c_profile', B, 'allsehend') == 1, 'Kosmisches Bewusstsein und Allsehendes Auge sind da')
check(call(B, 'api_o_me')['luxNew'] is False and sql(f"select count(*) from history where user_id='{B}' and kind='orden_belohnung'") == '1', 'nur einmal geschenkt')
check(call(B, 'api_sp_me')['lvl']['kosmos'] == 1 and call(B, 'api_c_me')['lvl']['allsehend'] == 1, 'in beiden Räumen sichtbar')

# ---------- 3. Wer schon gekauft hat, behält ----------
call(C, 'api_sp_me'); call(C, 'api_c_me')
sql(f"update s_profile set lvl = lvl || '{{\"kosmos\":1}}' where user_id = '{C}'; update c_profile set lvl = lvl || '{{\"allsehend\":1}}' where user_id = '{C}'")
sql(f"update o_profile set credit = '{{\"endzeit\":3,\"erwachen\":3,\"auge\":3}}', nacht_at = now() where user_id = '{C}'") if sql(f"select count(*) from o_profile where user_id='{C}'") == '1' else (call(C, 'api_o_me'), sql(f"update o_profile set credit = '{{\"endzeit\":3,\"erwachen\":3,\"auge\":3}}', nacht_at = now() where user_id = '{C}'"))
me = call(C, 'api_o_me')
check(me['elite'] and me['luxNew'] is False and lv('s_profile', C, 'kosmos') == 1, 'schon gekauft: bleibt, keine doppelte Vergabe')

# ---------- 4. Seite ----------
html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8'); app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8')
check('id="shArea"' in html and 'shArea' in app, 'Seite: ein Shop mit Bereichen')
print(f'\nAlle {ok} Prüfungen bestanden.')
