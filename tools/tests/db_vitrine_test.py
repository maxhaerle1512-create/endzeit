"""Tests für Version 1.0 „Nachtschicht“ (Teil 3, Migration 16): Erinnerungsstücke und Vitrine.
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
    return json.loads(sql(q))
def user(name):
    u = str(uuid.uuid4()); sql(f"insert into auth.users(id,email) values ('{u}','{name}@t')"); call(u, 'api_me'); call(u, 'api_set_name', {'name': name}); return u
def j(q): return json.loads(sql(q))
ok = 0
def check(cond, msg):
    global ok
    if not cond: print('FEHLER:', msg); sys.exit(1)
    ok += 1; print('ok ·', msg)
def err(fn, *a, **kw):
    try: fn(*a, **kw); return ''
    except RuntimeError as e: return str(e)

def st(u, code): return call(u, 'api_room_state', {'code': code})
# seit 1.4 Teil 2: Nach Meldung 3, 7 und 10 kommt die Lageentscheidung. Hier ohne Stimmen auswerten (Nein, Weltlage bleibt).
def dec_weiter(code): sql(f"select public.room_dec_close(id) from rooms where code = '{code}' and phase = 'dec'")
def ids(tier, n): return sql(f"select id from cards c where (public.card_target(c.id)->>'t')::int = {tier} and not exists (select 1 from riss_variants v where v.card_id = c.id) order by id limit {n}").split('\n')
def online(r): sql(f"update room_players set last_seen = now() where room_id = {r}")

A, B, C = user('Ada'), user('Ben'), user('Cem')
code = call(A, 'api_room_create', {})['code']
for u in (B, C): call(u, 'api_room_join', {'code': code})
call(A, 'api_room_start', {'code': code})
r = sql(f"select id from rooms where code = '{code}'")
S, D, F = ids(0, 1)[0], ids(4, 1)[0], ids(5, 1)[0]
deck = [F, 'sonne', F, F, F, S, F, F, F, F, D, F]
sql(f"update rooms set deck = array{deck}::text[], riss_idx = '{{1}}' where id = {r}; delete from room_riss where room_id = {r}; insert into room_riss values ({r}, 1, '{C}', 1)")

check(call(A, 'api_keepsakes', {}) == [], 'Vitrine ist am Anfang leer')
for i in range(12):
    online(r)
    if i == 9:
        sql(f"update room_players set hp = 5 where room_id = {r} and user_id = '{A}'; update room_players set hp = 0 where room_id = {r} and user_id = '{B}'")
        call(B, 'api_room_help', {'code': code, 'to': A, 'kind': 'hp'})
    if i == 11: sql(f"update room_players set hp = 3 where room_id = {r} and user_id = '{C}'")
    for u in (A, B, C):
        rea = 2 if (u == A and i == 5) or (u == B and i == 6) else 0
        call(u, 'api_room_vote', {'code': code, 'idx': i, 't': 0, 's': 0, 'r': rea})
    if i == 1:
        check(st(A, code)['phase'] == 'funk', 'Riss-Meldung: Funkphase')
        sql(f"update rooms set vote_until = clock_timestamp() + interval '9 seconds' where id = {r}")
        call(B, 'api_room_riss', {'code': code, 'idx': 1, 'act': 'suspect', 'to': C})
        call(A, 'api_room_riss', {'code': code, 'idx': 1, 'act': 'suspect', 'to': C})
        for u in (A, B, C): online(r); call(u, 'api_room_riss', {'code': code, 'idx': 1, 'act': 'done'})
    s = st(A, code)
    check(s['phase'] == 'reveal' and s['reveal']['idx'] == i, f'Meldung {i + 1} aufgedeckt') if i in (0, 1, 11) else None
    call(A, 'api_room_next', {'code': code, 'idx': i}); dec_weiter(code)

s = st(A, code); check(s['status'] == 'ended', 'Partie nach 12 Meldungen beendet')
K = {u: {k['kind']: k for k in call(u, 'api_keepsakes', {})} for u in (A, B, C)}
check(set(K[A]) == {'kopf'}, f'Ada: Kühler Kopf (ganze Partie, Vollalarm nur bei echter Gefahr) – {sorted(K[A])}')
check(set(K[B]) == {'riss', 'retter'}, f'Ben: Riss als Erster erkannt und Ada mit der Hilfslieferung gerettet – {sorted(K[B])}')
check(set(K[C]) == {'knapp'}, f'Cem: mit 3 HP knapp überlebt – {sorted(K[C])}')
check('sonne' not in K[B]['riss']['title'] and 'Sonnensturm' in K[B]['riss']['title'] and K[B]['riss']['mates'] == ['Ada', 'Cem'], 'Erinnerungsstück nennt Akte und Mitspieler')
check('3 HP' in K[C]['knapp']['line'] and K[C]['knapp']['t'] > 0, 'Erinnerungsstück hat einen Satz und ein Datum')
check('Ada' in K[B]['retter']['title'], 'Retter nennt den Geretteten')
fin = {x['id']: x for x in s['final']['standings']}
check([k['kind'] for k in fin[C]['keep']] == ['knapp'] and len(fin[B]['keep']) == 2, 'Ende der Partie zeigt die neuen Erinnerungsstücke')
check('permission denied' in err(sql, "begin; set local role authenticated; select * from keepsakes; commit;"), 'Vitrine ist nur über die eigene Abfrage lesbar')
check(call(B, 'api_keepsakes', {}) and all(k['kind'] in ('riss', 'retter') for k in call(B, 'api_keepsakes', {})), 'jeder sieht nur die eigenen Erinnerungsstücke')

# Kein „knapp überlebt“ ohne volle Partie
D2, E2 = user('Dora'), user('Emil')
c2 = call(D2, 'api_room_create', {})['code']; call(E2, 'api_room_join', {'code': c2}); call(D2, 'api_room_start', {'code': c2})
r2 = sql(f"select id from rooms where code = '{c2}'")
sql(f"update rooms set deck = array{[F] * 12}::text[], riss_idx = '{{}}' where id = {r2}; update room_players set hp = 0 where room_id = {r2} and user_id = '{E2}'; update room_players set hp = 150 where room_id = {r2} and user_id = '{D2}'")
call(E2, 'api_room_help', {'code': c2, 'to': D2, 'kind': 'hp'})
sql(f"update room_players set hp = 4 where room_id = {r2} and user_id = '{D2}'; update rooms set idx = 5 where id = {r2}")
for u in (D2, E2): online(r2); call(u, 'api_room_vote', {'code': c2, 'idx': 5, 't': 0, 's': 0, 'r': 0})
sql(f"update rooms set reveal = jsonb_set(reveal, '{{decided}}', 'true') where id = {r2}")
call(D2, 'api_room_next', {'code': c2, 'idx': 5})
check(st(D2, c2)['status'] == 'ended' and call(D2, 'api_keepsakes', {}) == [], 'abgebrochene Partie: kein „knapp überlebt“')

# Seite
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check('api_keepsakes' in app and 'Neu in deiner Vitrine' in app and 'id="bVitrine"' in html and 'id="vitrine"' in html, 'Seite hat die Vitrine und zeigt neue Erinnerungsstücke am Ende')
print(f'\nALLE {ok} PRÜFUNGEN BESTANDEN')
