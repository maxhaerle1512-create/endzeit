"""Tests für Version 1.1 „Krisenjahr“ (Teil 2, Migration 18): aktive Geräte im Einzelspieler.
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
def tg(card): return j(f"select public.card_target('{card}')")
def ids(tier, ty=None, n=1):
    q = f"select id from cards c where (public.card_target(c.id)->>'t')::int = {tier}" + (f" and c.ty = '{ty}'" if ty else '') + f" order by id limit {n}"
    return sql(q).split('\n')
def setdeck(st, cards): sql(f"update solo_runs set deck = array{cards}::text[] where id = {st['run']}")
def world(st): return j(f"select world from solo_runs where id = {st['run']}")
def setworld(st, w): sql(f"update solo_runs set world = '{json.dumps(w)}' where id = {st['run']}")
def full(u): sql(f"update players set bk = jsonb_set(bk, '{{hp}}', to_jsonb(public.bk_maxhp(bk))) where id = '{u}'")
def hp(u): return float(sql(f"select public.bk_hp(bk) from players where id = '{u}'"))
def own(u, gad): sql(f"update players set bk = jsonb_set(bk, '{{gad}}', coalesce(bk->'gad','{{}}') || '{json.dumps(gad)}') where id = '{u}'")
def ans(u, st, i, card, r=0):
    full(u); g = tg(card)
    return call(u, 'api_solo_answer', {'run': st['run'], 'idx': i, 't': g['t'], 's': g['s'], 'r': r})['result']
def use(u, st, i, g): return call(u, 'api_solo_gear', {'run': st['run'], 'idx': i, 'g': g})

A = user('Gero')
own(A, {'sensor': 1, 'funk': 1, 'wasser': 1, 'akku': 3, 'repbot': 1, 'schild': 1, 'abc': 1, 'tesla': 1, 'faraday': 1, 'notstrom': 1, 'blei': 2})
S, K, BIO, D = ids(0)[0], ids(1, 'klima')[0], ids(0, 'bio')[0], ids(4)[0]

# ---------- 1. Wahl ----------
check('Höchstens 3' in err(call, A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor', 'funk', 'akku', 'wasser']}), 'höchstens 3 Geräte')
check('Unbekanntes' in err(call, A, 'api_solo_start', {'path': 'winter', 'gear': ['blei']}), 'Bleipanzerung ist kein aktives Gerät')
B = user('Ohne')
check('nicht einsatzbereit' in err(call, B, 'api_solo_start', {'path': 'winter', 'gear': ['sensor']}), 'nur eigene Geräte')
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor', 'akku', 'akku', 'funk']})
G = {g['id']: g for g in st['gear']}
check(list(G) == ['sensor', 'akku', 'funk'] and G['akku']['left'] == 2 and G['sensor']['left'] == 1, 'Wahl gespeichert; Stufe 3 wirkt zweimal, doppelt gewählt zählt einmal')
check(call(A, 'api_solo_start', {'path': 'winter'})['gear'] == [], 'ohne Wahl keine Geräte')

# ---------- 2. Sofort-Geräte ----------
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor', 'funk', 'akku']}); setdeck(st, [S, D] + [K] * 10)
r = use(A, st, 0, 'sensor'); check(r['threat'] is True and r['gear'][0]['left'] == 0, 'Sensor: S-Akte ist echte Gefahr')
check(use(A, st, 0, 'sensor').get('dup'), 'gleiches Gerät für dieselbe Meldung: kein zweiter Verbrauch')
check('nicht gewählt' in err(use, A, st, 0, 'repbot'), 'nur gewählte Geräte')
r = use(A, st, 0, 'funk'); check(len(r['cnt']) == 6 and 'n' in r, 'Funkgerät: Verteilung der Einschätzungen')
sql(f"update solo_runs set energy = 10 where id = {st['run']}")
r = use(A, st, 0, 'akku'); check(r['energy'] == 13 and r['energyGain'] == 3, 'Akkubank: +3 Energie')
ans(A, st, 0, S, 1)
check('verbraucht' in err(use, A, st, 1, 'sensor'), 'Sensor ist danach verbraucht')
sql(f"update solo_runs set energy = 15 where id = {st['run']}")
r = use(A, st, 1, 'akku'); check(r['energy'] == 16 and r['energyGain'] == 1, 'Akkubank: höchstens bis 16')
check(next(g for g in r['gear'] if g['id'] == 'akku')['here'] and use(A, st, 1, 'akku').get('dup'), 'Stufe 3: höchstens einmal pro Meldung')
check('Falsche Akte' in err(use, A, st, 0, 'akku'), 'nur für die aktuelle Meldung')

st = call(A, 'api_solo_start', {'path': 'fieber', 'gear': ['wasser', 'repbot']}); setdeck(st, [K] * 12)
setworld(st, {'v': 1, 's': 2, 'r': 2}); r = use(A, st, 0, 'wasser'); check(r['world']['v'] == 2, 'Wasseraufbereitung: Versorgung +1')
sql(f"update players set bk = jsonb_set(bk, '{{hp}}', '10') where id = '{A}'")
check('nichts zu reparieren' in err(use, A, st, 0, 'repbot'), 'Reparatur-Bot: am Anfang der Partie gibt es nichts zu reparieren (kein Gratis-Heilen über Neustarts)')
sql(f"update solo_runs set idx = 1, results = '[{{\"idx\":0,\"dmg\":50,\"heal\":0}}]' where id = {st['run']}")
r = use(A, st, 1, 'repbot'); check(r['heal'] == 30 and hp(A) == 40, 'Reparatur-Bot: heilt 30 HP vom Schaden dieser Partie')

# ---------- 3. Scharf schalten ----------
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['schild', 'abc', 'tesla']}); setdeck(st, [S, BIO, S] + [K] * 9)
st0 = call(A, 'api_solo_start', {'path': 'winter'}); setdeck(st0, [S] * 12); r0 = ans(A, st0, 0, S, 0)
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['schild', 'abc', 'tesla']}); setdeck(st, [S, BIO, S] + [K] * 9)
r = use(A, st, 0, 'schild'); check(r['armed'] and r['gear'][0]['armed'], 'Schild ist für diese Meldung bereit')
r = ans(A, st, 0, S, 0)
check(r['base'] == round(r0['base'] / 2) and r['gearUsed'] == ['schild'], 'Schild: halber Treffer')
use(A, st, 1, 'abc'); r = ans(A, st, 1, BIO, 0)
check(r['base'] == round(r0['base'] / 2) and r['gearUsed'] == ['abc'], 'ABC-Filter: halber Bio-Treffer')
e = j(f"select energy from solo_runs where id = {st['run']}")
use(A, st, 2, 'tesla'); r = ans(A, st, 2, S, 2)
check(r['cost'] == 0 and r['gearUsed'] == ['tesla'] and j(f"select energy from solo_runs where id = {st['run']}") >= e, 'Tesla-Turm: Vollalarm ohne Energie')
check(sql(f"select gear_armed::text from solo_runs where id = {st['run']}") == '{}', 'scharfe Geräte verfallen nach der Meldung')

# ---------- 4. Strom, Faraday, Notstrom ----------
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor', 'faraday']}); setdeck(st, [ids(1, 'cyber')[0]] * 12)
check('wirkt von selbst' in err(use, A, st, 0, 'faraday'), 'Faraday-Käfig wirkt von selbst')
setworld(st, {'v': 2, 's': 1, 'r': 2}); r = ans(A, st, 0, ids(1, 'cyber')[0], 0)
check(r['world']['s'] == 1 and r['folge'] is None, 'Faraday-Käfig: Strom fällt nicht unter 1')
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor']}); setdeck(st, [S] * 12); setworld(st, {'v': 2, 's': 0, 'r': 2})
check('Kein Strom' in err(use, A, st, 0, 'sensor'), 'Strom 0 sperrt Geräte')
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor', 'notstrom']}); setdeck(st, [S] * 12); setworld(st, {'v': 2, 's': 0, 'r': 2})
check(use(A, st, 0, 'sensor')['threat'], 'mit Notstrom-Diesel laufen Geräte auch bei Strom 0')

# ---------- 5. Grenzen ----------
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor']}); sql(f"update solo_runs set path_id = null where id = {st['run']}")
check('nur im Krisenjahr' in err(use, A, st, 0, 'sensor'), 'Geräte nur im Krisenjahr')
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['akku']}); setdeck(st, [K] * 12)
for i in range(3): ans(A, st, i, K, 1)
check('Lageentscheidung' in err(use, A, st, 3, 'akku'), 'erst die Lageentscheidung, dann Geräte')
sql(f"update players set bk = jsonb_set(bk, '{{ihp}}', coalesce(bk->'ihp','{{}}') || '{{\"tesla\": 0}}') where id = '{A}'")
check('nicht einsatzbereit' in err(call, A, 'api_solo_start', {'path': 'winter', 'gear': ['tesla']}), 'zerstörtes Gerät kann nicht gewählt werden')
st = call(A, 'api_solo_start', {'path': 'winter', 'gear': ['sensor', 'faraday']})
sql(f"update players set bk = jsonb_set(bk, '{{ihp}}', coalesce(bk->'ihp','{{}}') || '{{\"sensor\": 0}}') where id = '{A}'")
check('zerstört' in err(use, A, st, 0, 'sensor'), 'in der Partie zerstörtes Gerät wirkt nicht mehr')
check(st['gear'][1]['left'] == 1, 'passive Geräte: keine doppelte Ladung')
check('permission denied' in err(sql, "begin; set local role authenticated; select public.g_gear(); select * from solo_runs; commit;"), 'kein direkter Zugriff auf Runden')

app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); html = (ROOT / 'web' / 'index.html').read_text(encoding='utf8')
check('api_solo_gear' in app and 'id="gearOv"' in html and 'id="gearBar"' in html, 'Seite: Gerätewahl und Geräteleiste')
print(f'\nALLE {ok} PRÜFUNGEN BESTANDEN')
