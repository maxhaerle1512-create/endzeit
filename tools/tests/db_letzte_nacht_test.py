"""Tests für Version 1.2 „Ein Bunker“ (Teil 6, Migration 24): Abschlussprüfung „Die letzte Nacht“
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
def heal(u): sql(f"update players set bk = jsonb_set(bk, '{{hp}}', to_jsonb(public.bk_maxhp(bk))) where id = '{u}'")
def full(u, n=3): call(u, 'api_o_me'); sql(f"update o_profile set credit = '{{\"endzeit\":{n},\"erwachen\":3,\"auge\":3}}' where user_id = '{u}'")
def play(u, st, keep=True):
    """Spielt alle 12 Akten (immer Vollalarm, soweit Energie reicht) und trifft die Lageentscheidungen."""
    for i in range(12):
        if keep: heal(u)
        card = sql(f"select deck[{i + 1}] from solo_runs where id = {st['run']}")
        t = j(f"select public.card_target('{card}')")
        en, c2, c1 = map(int, sql(f"select energy || ',' || world_cost(world, 2) || ',' || world_cost(world, 1) from solo_runs where id = {st['run']}").split(','))
        call(u, 'api_solo_answer', {'run': st['run'], 'idx': i, 't': t['t'], 's': t['s'], 'r': 2 if en >= c2 else 1 if en >= c1 else 0})
        if i + 1 in (3, 7, 10) and not (sql(f"select fell from solo_runs where id = {st['run']}") == 't'):
            call(u, 'api_solo_decide', {'run': st['run'], 'yes': False, 'after': i + 1})
    return call(u, 'api_solo_finish', {'run': st['run']})

A, B, C = user('Ada'), user('Ben'), user('Cem')
# ---------- 1. Versteckt ----------
paths = set()
for k in range(12): paths.add(call(C, 'api_solo_start', {})['path']['id'])
check('nacht' not in paths and len(paths) == 3, f'freies Krisenjahr zieht nie die letzte Nacht ({sorted(paths)})')
check(sql("select count(*) from crisis_paths where not hidden") == '3' and sql("select week_path('2027-W03')") != 'nacht', 'Krise der Woche nimmt nur normale Verläufe')
st = call(C, 'api_solo_start', {'path': 'nacht'})
check(st['path']['id'] != 'nacht', 'über „path“ kommt man nicht in die letzte Nacht')

# ---------- 2. Freischaltung ----------
check('drei Säulen' in err(call, A, 'api_solo_start', {'mode': 'nacht'}), 'ohne erfüllte Säulen gesperrt')
full(A, 2)
ex = call(A, 'api_o_me')['exam']
check(ex['open'] is False and ex['passed'] is False, 'zwei Säulen voll, eine nicht: noch gesperrt')
full(A)
ex = call(A, 'api_o_me')['exam']; me = call(A, 'api_o_me')
check(ex['open'] is True and ex['today'] is False and not me['elite'], 'alle drei Säulen voll: Prüfung offen, aber noch nicht Elite')

# ---------- 3. Start ----------
st = call(A, 'api_solo_start', {'mode': 'nacht'})
check(st['path']['id'] == 'nacht' and st['nacht'] is True and st['energy'] == 12 and st['world'] == {'v': 1, 's': 1, 'r': 1}, 'Start: Weltwerte 1, Energie 12')
run = j(f"select json_build_object('e', energy, 'w', world, 'n', array_length(deck, 1)) from solo_runs where id = {st['run']}")
check(run == {'e': 12, 'w': {'v': 1, 's': 1, 'r': 1}, 'n': 12}, 'auch gespeichert: 12 Akten, Energie 12, Weltwerte 1')
deck = sql(f"select array_to_string(deck, ',') from solo_runs where id = {st['run']}").split(',')
myths = [c for c in deck if c in ('chemtrail', 'g5', 'pol', 'tsunami')]
check(len(myths) == 2 and deck[2] in ('chemtrail', 'g5') and deck[8] in ('pol', 'tsunami'), 'genau 2 Mythen, auf Platz 3 und 9')
check(deck[11] in ('atom', 'ki'), 'das Finale ist Atomkrieg oder KI-Kontrollverlust')
check('schon versucht' in err(call, A, 'api_solo_start', {'mode': 'nacht'}), 'nur ein Versuch pro Tag')

# ---------- 4. Bestehen ----------
r = play(A, st)
check(not (sql(f"select fell from solo_runs where id = {st['run']}") == 't'), 'Bunker steht am Ende')
me = call(A, 'api_o_me')
check(me['exam']['passed'] and me['elite'] and me['newElite'] and me['eliteNr'] == 1, 'bestanden → Elite, Auserwählter Nr. 1')
check(sql(f"select count(*) from history where user_id = '{A}' and kind = 'letzte_nacht'") == '1', 'steht im Verlauf')

# ---------- 5. Durchfallen, nächster Tag ----------
full(B)
st = call(B, 'api_solo_start', {'mode': 'nacht'})
sql(f"update players set bk = jsonb_set(bk, '{{hp}}', '1') where id = '{B}'")
card = sql(f"select deck[1] from solo_runs where id = {st['run']}"); t = j(f"select public.card_target('{card}')")
call(B, 'api_solo_answer', {'run': st['run'], 'idx': 0, 't': (t['t'] + 3) % 6, 's': t['s'], 'r': 0})
check((sql(f"select fell from solo_runs where id = {st['run']}") == 't'), 'Bunker bricht zusammen')
call(B, 'api_solo_finish', {'run': st['run']}); heal(B)
me = call(B, 'api_o_me')
check(not me['exam']['passed'] and not me['elite'] and me['exam']['today'], 'durchgefallen: keine Elite, heute kein Versuch mehr')
sql(f"update solo_runs set created_at = created_at - interval '1 day' where user_id = '{B}' and path_id = 'nacht'")
st = call(B, 'api_solo_start', {'mode': 'nacht'})
check(st['nacht'], 'am nächsten Tag geht es wieder')
call(B, 'api_solo_start', {})
check(sql(f"select status from solo_runs where id = {st['run']}") == 'abandoned' and 'schon versucht' in err(call, B, 'api_solo_start', {'mode': 'nacht'}), 'abgebrochener Versuch zählt für heute')

# ---------- 6. Seite ----------
app = (ROOT / 'web' / 'app.js').read_text(encoding='utf8'); od = (ROOT / 'web' / 'orden.js').read_text(encoding='utf8')
check("soloGo('nacht')" in od and "mode==='nacht'" in app, 'Seite: Prüfung startet aus dem Orden')
print(f'\nAlle {ok} Prüfungen bestanden.')
